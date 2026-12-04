package com.codenova.backend.comparison;

import com.codenova.backend.ai.LlmException;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.comparison.Comparison.Candidate;
import com.codenova.backend.comparison.Comparison.Recommendation;
import com.codenova.backend.comparison.Comparison.Row;
import com.codenova.backend.comparison.ComparisonExplainer.Explanation;
import com.codenova.backend.evaluation.Evaluation;
import com.codenova.backend.evaluation.EvaluationDtos;
import com.codenova.backend.evaluation.EvaluationService;
import com.codenova.backend.job.Job;
import com.codenova.backend.job.RecruiterJobService;
import com.codenova.backend.realtime.RealtimeNotifier;
import com.codenova.backend.realtime.StatusEvent;
import com.codenova.backend.task.TaskHandler;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskStateStore.TaskField;
import com.codenova.backend.task.TaskType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Candidate comparisons. Creating one builds the matrix and ranking at once and queues only the AI explanation, so a
 * failed explanation never hides the matrix.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ComparisonService implements TaskHandler {

	public static final TaskField FIELD = TaskField.of(Comparison.class);
	private static final int MIN_CANDIDATES = 2;
	private static final int MAX_CANDIDATES = 5;

	private final MongoTemplate mongo;
	private final RecruiterJobService jobs;
	private final EvaluationService evaluations;
	private final ComparisonExplainer explainer;
	private final TaskPublisher publisher;
	private final TaskStateStore states;
	private final RealtimeNotifier notifier;

	public record CreateComparisonRequest(@NotNull @Size(min = MIN_CANDIDATES, max = MAX_CANDIDATES) List<String> evaluationIds) {
	}

	public record ComparisonResponse(String id, String jobId, TaskStatus status, TaskError error,
			List<com.codenova.backend.job.Requirement> requirements, List<Candidate> candidates, List<Row> matrix,
			Recommendation recommendation, String summary, List<String> similarities, List<String> differences,
			List<String> tradeOffs, List<String> pointsToVerify, String notice, boolean outdated, Instant createdAt) {

		static ComparisonResponse from(Comparison c, Job job) {
			boolean outdated = job != null && job.getRequirementsVersion() != c.getRequirementsVersion();
			return new ComparisonResponse(c.getId(), c.getJobId(), c.getStatus(), c.getError(), c.getRequirements(),
					c.getCandidates(), c.getMatrix(), c.getRecommendation(), c.getSummary(), orEmpty(c.getSimilarities()),
					orEmpty(c.getDifferences()), orEmpty(c.getTradeOffs()), orEmpty(c.getPointsToVerify()),
					Comparison.NOTICE, outdated, c.getCreatedAt());
		}
	}

	public ComparisonResponse create(AuthUser caller, String jobId, CreateComparisonRequest request) {
		Job job = jobs.findOwn(caller, jobId);
		List<String> ids = request.evaluationIds().stream().distinct().toList();
		if (ids.size() < MIN_CANDIDATES) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Select at least two different candidates.",
					Map.of("evaluationIds", "2 to 5 different candidates"));
		}
		Map<String, Evaluation> found = evaluations.findCompletedForJob(jobId, ids).stream()
				.collect(Collectors.toMap(Evaluation::getId, Function.identity()));
		boolean allReady = found.size() == ids.size()
				&& found.values().stream().noneMatch(e -> EvaluationDtos.isOutdated(e, job));
		if (!allReady) {
			throw ApiException.conflict("NOT_READY",
					"Every selected candidate must have a completed, up-to-date evaluation for this job.");
		}
		List<Evaluation> selected = ids.stream().map(found::get).toList();

		Comparison comparison = new Comparison();
		comparison.setJobId(jobId);
		comparison.setCompanyId(job.getCompanyId());
		comparison.setRecruiterId(caller.id());
		comparison.setEvaluationIds(ids);
		comparison.setRequirementsVersion(job.getRequirementsVersion());
		ComparisonBuilder.build(comparison, job.getRequirements(), selected);
		comparison.setStatus(TaskStatus.PENDING);
		comparison.setCreatedAt(Instant.now());
		comparison.setUpdatedAt(comparison.getCreatedAt());
		comparison = mongo.insert(comparison);
		queue(comparison);
		return ComparisonResponse.from(comparison, job);
	}

	public List<ComparisonResponse> listForJob(AuthUser caller, String jobId) {
		Job job = jobs.findOwn(caller, jobId);
		Query query = Query.query(Criteria.where("jobId").is(jobId).and("recruiterId").is(caller.id()))
				.with(Sort.by(Sort.Direction.DESC, "createdAt"));
		return mongo.find(query, Comparison.class).stream().map(c -> ComparisonResponse.from(c, job)).toList();
	}

	public ComparisonResponse get(AuthUser caller, String id) {
		Comparison comparison = findOwn(caller, id);
		return ComparisonResponse.from(comparison, mongo.findById(comparison.getJobId(), Job.class));
	}

	public ComparisonResponse retry(AuthUser caller, String id) {
		Comparison comparison = findOwn(caller, id);
		if (!states.transition(FIELD, id, TaskStatus.PENDING, TaskStatus.FAILED)) {
			throw ApiException.conflict("INVALID_STATE", "Only a failed comparison can be retried.");
		}
		comparison.setStatus(TaskStatus.PENDING);
		comparison.setError(null);
		queue(comparison);
		return ComparisonResponse.from(comparison, mongo.findById(comparison.getJobId(), Job.class));
	}

	@Override
	public TaskType type() {
		return TaskType.COMPARISON;
	}

	/** Writes the AI explanation. The matrix and ranking are already saved and are not touched. */
	@Override
	public void handle(String comparisonId) {
		if (!states.transition(FIELD, comparisonId, TaskStatus.PROCESSING, TaskStatus.PENDING)) {
			return;
		}
		Comparison comparison = mongo.findById(comparisonId, Comparison.class);
		if (comparison == null) {
			return;
		}
		notify(comparison, TaskStatus.PROCESSING, null);
		try {
			Job job = mongo.findById(comparison.getJobId(), Job.class);
			String jobTitle = job == null ? "the job" : job.getTitle();
			Explanation explanation = explainer.explain(jobTitle, comparison);
			Recommendation r = comparison.getRecommendation();
			mongo.updateFirst(Query.query(Criteria.where("_id").is(comparisonId)), new Update()
					.set("summary", explanation.summary()).set("similarities", explanation.similarities())
					.set("differences", explanation.differences()).set("tradeOffs", explanation.tradeOffs())
					.set("pointsToVerify", explanation.pointsToVerify())
					.set("recommendation", new Recommendation(r.evaluationId(), r.name(), r.tied(),
							explanation.recommendationReasoning()))
					.set("status", TaskStatus.COMPLETED.name()).unset("error").set("updatedAt", Instant.now()),
					Comparison.class);
			notify(comparison, TaskStatus.COMPLETED, null);
		}
		catch (LlmException e) {
			fail(comparison, e.toTaskError());
		}
		catch (RuntimeException e) {
			log.error("Comparison {} failed unexpectedly: {}", comparisonId, e.toString());
			fail(comparison, new TaskError("INTERNAL_ERROR", "Something went wrong while explaining the comparison. Please retry."));
		}
	}

	private Comparison findOwn(AuthUser caller, String id) {
		Comparison comparison = mongo.findOne(
				Query.query(Criteria.where("_id").is(id).and("recruiterId").is(caller.id())), Comparison.class);
		if (comparison == null) {
			throw ApiException.notFound("Comparison");
		}
		return comparison;
	}

	private void queue(Comparison comparison) {
		if (!publisher.tryPublish(TaskType.COMPARISON, comparison.getId())) {
			states.fail(FIELD, comparison.getId(), TaskPublisher.QUEUE_UNAVAILABLE);
			comparison.setStatus(TaskStatus.FAILED);
			comparison.setError(TaskPublisher.QUEUE_UNAVAILABLE);
		}
	}

	private void fail(Comparison comparison, TaskError error) {
		states.fail(FIELD, comparison.getId(), error);
		notify(comparison, TaskStatus.FAILED, error);
	}

	private void notify(Comparison comparison, TaskStatus status, TaskError error) {
		notifier.notifyUser(comparison.getRecruiterId(),
				StatusEvent.of("COMPARISON", comparison.getId(), status, comparison.getJobId(), error));
	}

	private static List<String> orEmpty(List<String> list) {
		return list == null ? List.of() : list;
	}
}
