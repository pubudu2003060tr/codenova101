package com.codenova.backend.job;

import com.codenova.backend.ai.LlmException;
import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.Texts;
import com.codenova.backend.job.JobEnums.JobSource;
import com.codenova.backend.job.JobEnums.JobStatus;
import com.codenova.backend.realtime.RealtimeNotifier;
import com.codenova.backend.realtime.StatusEvent;
import com.codenova.backend.task.Prerequisites;
import com.codenova.backend.task.TaskHandler;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskStateStore.TaskField;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/** Extracts a job's requirements once per version of its text. Shared by applicant and recruiter flows. */
@Slf4j
@Service
@RequiredArgsConstructor
public class JobRequirementsService implements TaskHandler {

	public static final TaskField FIELD = new TaskField(Job.class, "requirementsStatus", "requirementsError");

	private final MongoTemplate mongo;
	private final TaskStateStore states;
	private final RequirementExtractor extractor;
	private final RealtimeNotifier notifier;
	private final TaskPublisher publisher;

	@Override
	public TaskType type() {
		return TaskType.JOB_REQUIREMENTS;
	}

	@Override
	public void handle(String jobId) {
		if (states.transition(FIELD, jobId, TaskStatus.PROCESSING, TaskStatus.PENDING)) {
			process(jobId);
		}
	}

	/** Returns the job with completed requirements, extracting them first if needed. */
	public Job ensureRequirements(String jobId) {
		return Prerequisites.ensure("job description", () -> Optional.ofNullable(mongo.findById(jobId, Job.class)),
				Job::getRequirementsStatus, Job::getRequirementsError,
				() -> states.transition(FIELD, jobId, TaskStatus.PROCESSING, TaskStatus.PENDING, TaskStatus.FAILED),
				() -> process(jobId));
	}

	/**
	 * Returns the applicant's private job for this title and description, creating it when it does not exist yet. The
	 * same text analysed again reuses the job, so its requirements are not extracted twice.
	 */
	public Job findOrCreateCustomJob(String ownerId, String title, String description) {
		String cleanTitle = Texts.clean(title, 150);
		String cleanDescription = description.strip();
		String hash = Texts.sha256(Texts.normalise(cleanTitle) + "\n" + Texts.normalise(cleanDescription));
		Job existing = mongo.findOne(Query.query(Criteria.where("ownerId").is(ownerId)
				.and("source").is(JobSource.CUSTOM.name()).and("contentHash").is(hash)), Job.class);
		if (existing != null) {
			return existing;
		}
		Job job = new Job();
		job.setSource(JobSource.CUSTOM);
		job.setOwnerId(ownerId);
		job.setTitle(cleanTitle);
		job.setDescription(cleanDescription);
		job.setStatus(JobStatus.DRAFT);
		job.setContentHash(hash);
		job.setRequirementsStatus(TaskStatus.PENDING);
		job.setRequirementsVersion(1);
		job.setCreatedAt(Instant.now());
		job.setUpdatedAt(job.getCreatedAt());
		return mongo.insert(job);
	}

	/** Expects the job to be claimed (PROCESSING). Always ends in COMPLETED or FAILED. */
	private void process(String jobId) {
		Job job = mongo.findById(jobId, Job.class);
		if (job == null) {
			return;
		}
		int version = job.getRequirementsVersion();
		notify(job, TaskStatus.PROCESSING, null);
		try {
			List<Requirement> requirements = extractor.extract(job);
			// Saved only if the job text did not change while the model was working.
			long saved = mongo.updateFirst(
					Query.query(Criteria.where("_id").is(jobId).and("requirementsVersion").is(version)),
					new Update().set("requirements", requirements)
							.set("requirementsStatus", TaskStatus.COMPLETED.name())
							.unset("requirementsError").set("updatedAt", Instant.now()),
					Job.class).getModifiedCount();
			if (saved == 1) {
				notify(job, TaskStatus.COMPLETED, null);
				// Company jobs get a knowledge graph; its skill relations are built in the background (optional).
				if (job.getSource() == JobSource.COMPANY) {
					publisher.tryPublish(TaskType.SKILL_RELATIONS, jobId);
				}
			}
		}
		catch (LlmException e) {
			fail(job, version, e.toTaskError());
		}
		catch (RuntimeException e) {
			log.error("Requirement extraction failed unexpectedly for job {}: {}", jobId, e.toString());
			fail(job, version, new TaskError("INTERNAL_ERROR", "Something went wrong while reading the job description. Please retry."));
		}
	}

	/** Recorded only if the job text did not change meanwhile; a newer extraction is then already queued. */
	private void fail(Job job, int version, TaskError error) {
		long saved = mongo.updateFirst(
				Query.query(Criteria.where("_id").is(job.getId()).and("requirementsVersion").is(version)),
				new Update().set("requirementsStatus", TaskStatus.FAILED.name()).set("requirementsError", error)
						.set("updatedAt", Instant.now()),
				Job.class).getModifiedCount();
		if (saved == 1) {
			notify(job, TaskStatus.FAILED, error);
		}
	}

	private void notify(Job job, TaskStatus status, TaskError error) {
		notifier.notifyUser(job.getOwnerId(),
				StatusEvent.of("JOB_REQUIREMENTS", job.getId(), status, job.getId(), error));
	}
}
