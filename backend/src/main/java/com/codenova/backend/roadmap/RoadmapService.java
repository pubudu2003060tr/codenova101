package com.codenova.backend.roadmap;

import com.codenova.backend.ai.LlmException;
import com.codenova.backend.analysis.Analysis;
import com.codenova.backend.analysis.AnalysisService;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.PageResponse;
import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.job.Job;
import com.codenova.backend.realtime.RealtimeNotifier;
import com.codenova.backend.realtime.StatusEvent;
import com.codenova.backend.task.TaskHandler;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskStateStore.TaskField;
import com.codenova.backend.task.TaskType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/** Applicant learning roadmaps: creation, reading, retry and the background generation task. */
@Slf4j
@Service
@RequiredArgsConstructor
public class RoadmapService implements TaskHandler {

	public static final TaskField FIELD = TaskField.of(Roadmap.class);

	private final MongoTemplate mongo;
	private final AnalysisService analysisService;
	private final RoadmapGenerator generator;
	private final TaskPublisher publisher;
	private final TaskStateStore states;
	private final RealtimeNotifier notifier;

	public record CreateRoadmapRequest(@NotNull @Min(1) @Max(52) Integer weeks, @Min(1) @Max(80) Integer hoursPerWeek) {
	}

	public record RoadmapResponse(String id, String analysisId, String jobTitle, TaskStatus status, TaskError error,
			int weeks, Integer hoursPerWeek, List<String> objectives, List<Roadmap.Milestone> milestones,
			List<Roadmap.Project> projects, String disclaimer, Instant createdAt) {

		static RoadmapResponse from(Roadmap r) {
			return new RoadmapResponse(r.getId(), r.getAnalysisId(), r.getJobTitle(), r.getStatus(), r.getError(),
					r.getWeeks(), r.getHoursPerWeek(), orEmpty(r.getObjectives()), orEmpty(r.getMilestones()),
					orEmpty(r.getProjects()), Roadmap.DISCLAIMER, r.getCreatedAt());
		}
	}

	public RoadmapResponse create(AuthUser caller, String analysisId, CreateRoadmapRequest request) {
		Analysis analysis = analysisService.findOwned(caller, analysisId);
		if (analysis.getStatus() != TaskStatus.COMPLETED) {
			throw ApiException.conflict("NOT_READY", "Finish the gap analysis before creating a roadmap.");
		}
		Job job = mongo.findById(analysis.getJobId(), Job.class);
		Roadmap roadmap = new Roadmap();
		roadmap.setApplicantId(caller.id());
		roadmap.setAnalysisId(analysisId);
		roadmap.setJobTitle(job == null ? null : job.getTitle());
		roadmap.setWeeks(request.weeks());
		roadmap.setHoursPerWeek(request.hoursPerWeek());
		roadmap.setStatus(TaskStatus.PENDING);
		roadmap.setCreatedAt(Instant.now());
		roadmap.setUpdatedAt(roadmap.getCreatedAt());
		roadmap = mongo.insert(roadmap);
		queue(roadmap);
		return RoadmapResponse.from(roadmap);
	}

	/** @param analysisId optional: only the roadmaps of this analysis */
	public PageResponse<RoadmapResponse> list(AuthUser caller, String analysisId, int page, int size) {
		Criteria criteria = Criteria.where("applicantId").is(caller.id());
		if (analysisId != null && !analysisId.isBlank()) {
			criteria = criteria.and("analysisId").is(analysisId);
		}
		Query query = Query.query(criteria).with(Sort.by(Sort.Direction.DESC, "createdAt"));
		long total = mongo.count(query, Roadmap.class);
		List<RoadmapResponse> items = mongo.find(query.skip((long) page * size).limit(size), Roadmap.class).stream()
				.map(RoadmapResponse::from).toList();
		return new PageResponse<>(items, page, size, total);
	}

	public RoadmapResponse get(AuthUser caller, String id) {
		return RoadmapResponse.from(findOwned(caller, id));
	}

	public RoadmapResponse retry(AuthUser caller, String id) {
		findOwned(caller, id);
		if (!states.transition(FIELD, id, TaskStatus.PENDING, TaskStatus.FAILED)) {
			throw ApiException.conflict("INVALID_STATE", "Only a failed roadmap can be retried.");
		}
		Roadmap roadmap = mongo.findById(id, Roadmap.class);
		queue(roadmap);
		return RoadmapResponse.from(roadmap);
	}

	@Override
	public TaskType type() {
		return TaskType.ROADMAP;
	}

	@Override
	public void handle(String roadmapId) {
		if (!states.transition(FIELD, roadmapId, TaskStatus.PROCESSING, TaskStatus.PENDING)) {
			return;
		}
		Roadmap roadmap = mongo.findById(roadmapId, Roadmap.class);
		if (roadmap == null) {
			return;
		}
		notify(roadmap, TaskStatus.PROCESSING, null);
		try {
			Analysis analysis = mongo.findById(roadmap.getAnalysisId(), Analysis.class);
			if (analysis == null || analysis.getStatus() != TaskStatus.COMPLETED || analysis.getMatches() == null) {
				fail(roadmap, new TaskError("NOT_READY", "The gap analysis for this roadmap is not available. Run it again."));
				return;
			}
			RoadmapGenerator.Result result = generator.generate(roadmap.getJobTitle(), analysis.getMatches(),
					roadmap.getWeeks(), roadmap.getHoursPerWeek());
			mongo.updateFirst(Query.query(Criteria.where("_id").is(roadmapId)), new Update()
					.set("objectives", result.objectives()).set("milestones", result.milestones())
					.set("projects", result.projects()).set("status", TaskStatus.COMPLETED.name()).unset("error")
					.set("updatedAt", Instant.now()), Roadmap.class);
			notify(roadmap, TaskStatus.COMPLETED, null);
		}
		catch (LlmException e) {
			fail(roadmap, e.toTaskError());
		}
		catch (RuntimeException e) {
			log.error("Roadmap {} failed unexpectedly: {}", roadmapId, e.toString());
			fail(roadmap, new TaskError("INTERNAL_ERROR", "Something went wrong while creating the roadmap. Please retry."));
		}
	}

	private Roadmap findOwned(AuthUser caller, String id) {
		Roadmap roadmap = mongo.findOne(Query.query(Criteria.where("_id").is(id).and("applicantId").is(caller.id())),
				Roadmap.class);
		if (roadmap == null) {
			throw ApiException.notFound("Roadmap");
		}
		return roadmap;
	}

	private void queue(Roadmap roadmap) {
		if (!publisher.tryPublish(TaskType.ROADMAP, roadmap.getId())) {
			states.fail(FIELD, roadmap.getId(), TaskPublisher.QUEUE_UNAVAILABLE);
			roadmap.setStatus(TaskStatus.FAILED);
			roadmap.setError(TaskPublisher.QUEUE_UNAVAILABLE);
		}
	}

	private void fail(Roadmap roadmap, TaskError error) {
		states.fail(FIELD, roadmap.getId(), error);
		notify(roadmap, TaskStatus.FAILED, error);
	}

	private void notify(Roadmap roadmap, TaskStatus status, TaskError error) {
		notifier.notifyUser(roadmap.getApplicantId(), StatusEvent.of("ROADMAP", roadmap.getId(), status, null, error));
	}

	private static <T> List<T> orEmpty(List<T> list) {
		return list == null ? List.of() : list;
	}
}
