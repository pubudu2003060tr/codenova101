package com.codenova.backend.graph;

import com.codenova.backend.ai.LlmException;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.job.Job;
import com.codenova.backend.job.JobEnums.JobSource;
import com.codenova.backend.job.SkillRelation;
import com.codenova.backend.realtime.RealtimeNotifier;
import com.codenova.backend.realtime.StatusEvent;
import com.codenova.backend.task.TaskHandler;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskType;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/**
 * Builds the RELATED_TO edges of a company job's knowledge graph: one model call per requirements version, queued
 * after the requirements are extracted. Optional: when the call fails the graph is drawn without these edges and
 * nothing else is affected, so there is no FAILED status and no retry button.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SkillRelationsService implements TaskHandler {

	/** Event sent to the job owner when relations were saved, so an open graph page can reload. */
	public static final String EVENT_TYPE = "SKILL_RELATIONS";

	private final MongoTemplate mongo;
	private final SkillRelationExtractor extractor;
	private final TaskPublisher publisher;
	private final RealtimeNotifier notifier;

	@Override
	public TaskType type() {
		return TaskType.SKILL_RELATIONS;
	}

	/** True when the relations were never built for the job's current requirements. */
	static boolean missing(Job job) {
		return job.getSource() == JobSource.COMPANY && job.getRequirementsStatus() == TaskStatus.COMPLETED
				&& !Objects.equals(job.getSkillRelationsVersion(), job.getRequirementsVersion());
	}

	/** Queues the relations when they are missing, for example for jobs created before this feature. */
	public void requestIfMissing(Job job) {
		if (missing(job)) {
			publisher.tryPublish(TaskType.SKILL_RELATIONS, job.getId());
		}
	}

	@Override
	public void handle(String jobId) {
		Job job = mongo.findById(jobId, Job.class);
		if (job == null || !missing(job)) {
			return;
		}
		int version = job.getRequirementsVersion();
		// Claim this version first, so a duplicate message (or a failure) does not cause a second model call.
		long claimed = mongo.updateFirst(
				Query.query(Criteria.where("_id").is(jobId).and("requirementsVersion").is(version)
						.and("skillRelationsVersion").ne(version)),
				new Update().set("skillRelationsVersion", version).set("skillRelations", List.of()),
				Job.class).getModifiedCount();
		if (claimed != 1) {
			return;
		}
		List<SkillRelation> relations;
		try {
			relations = extractor.extract(job.getRequirements());
		}
		catch (LlmException e) {
			log.warn("Skill relations skipped for job {}: {}", jobId, e.getCode());
			return;
		}
		catch (RuntimeException e) {
			log.error("Skill relations failed unexpectedly for job {}: {}", jobId, e.toString());
			return;
		}
		// Saved only if the job text did not change while the model was working.
		long saved = mongo.updateFirst(
				Query.query(Criteria.where("_id").is(jobId).and("requirementsVersion").is(version)
						.and("skillRelationsVersion").is(version)),
				new Update().set("skillRelations", relations), Job.class).getModifiedCount();
		if (saved == 1 && !relations.isEmpty()) {
			notifier.notifyUser(job.getOwnerId(), StatusEvent.of(EVENT_TYPE, jobId, TaskStatus.COMPLETED, jobId, null));
		}
	}
}
