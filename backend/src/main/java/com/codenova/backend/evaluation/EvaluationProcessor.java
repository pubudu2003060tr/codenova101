package com.codenova.backend.evaluation;

import com.codenova.backend.ai.LlmException;
import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.Texts;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.cv.CvProfileService;
import com.codenova.backend.evaluation.EvaluationInsightsGenerator.Insights;
import com.codenova.backend.job.Job;
import com.codenova.backend.job.JobRequirementsService;
import com.codenova.backend.matching.Match;
import com.codenova.backend.matching.RequirementMatcher;
import com.codenova.backend.matching.Score;
import com.codenova.backend.realtime.RealtimeNotifier;
import com.codenova.backend.realtime.StatusEvent;
import com.codenova.backend.task.Prerequisites.PrerequisiteException;
import com.codenova.backend.task.TaskHandler;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskStateStore.TaskField;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

/**
 * Evaluates one candidate: CV profile and job requirements (reused or created), requirement matching with evidence
 * checks, score by code, then strengths and points to verify. Each candidate is its own task, so one failed CV does
 * not affect the others.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EvaluationProcessor implements TaskHandler {

	public static final TaskField FIELD = TaskField.of(Evaluation.class);

	private final MongoTemplate mongo;
	private final TaskStateStore states;
	private final CvProfileService cvProfiles;
	private final JobRequirementsService jobRequirements;
	private final RequirementMatcher matcher;
	private final EvaluationInsightsGenerator insightsGenerator;
	private final RealtimeNotifier notifier;

	@Override
	public TaskType type() {
		return TaskType.EVALUATION;
	}

	@Override
	public void handle(String evaluationId) {
		if (!states.transition(FIELD, evaluationId, TaskStatus.PROCESSING, TaskStatus.PENDING)) {
			return;
		}
		Evaluation evaluation = mongo.findById(evaluationId, Evaluation.class);
		if (evaluation == null) {
			return;
		}
		notify(evaluation, TaskStatus.PROCESSING, null);
		try {
			Cv cv = cvProfiles.ensureProfile(evaluation.getCvId());
			String name = candidateName(cv, evaluation.getFileName());
			Job job = jobRequirements.ensureRequirements(evaluation.getJobId());
			List<Match> matches = evaluation.getMatches();
			if (matches == null || !Objects.equals(evaluation.getRequirementsVersion(), job.getRequirementsVersion())) {
				matches = matcher.match(job.getRequirements(), cv.getText());
				mongo.updateFirst(byId(evaluationId), new Update().set("matches", matches)
						.set("score", Score.of(matches)).set("requirementsVersion", job.getRequirementsVersion())
						.set("candidateName", name).set("updatedAt", Instant.now()), Evaluation.class);
			}
			Insights insights = insightsGenerator.generate(job.getTitle(), matches, cv.getTimelineFlags());
			mongo.updateFirst(byId(evaluationId), new Update().set("strengths", insights.strengths())
					.set("pointsToVerify", insights.pointsToVerify())
					.set("interviewQuestions", insights.interviewQuestions()).set("candidateName", name)
					.set("status", TaskStatus.COMPLETED.name()).unset("error").set("updatedAt", Instant.now()),
					Evaluation.class);
			notify(evaluation, TaskStatus.COMPLETED, null);
		}
		catch (PrerequisiteException e) {
			fail(evaluation, e.getError());
		}
		catch (LlmException e) {
			fail(evaluation, e.toTaskError());
		}
		catch (RuntimeException e) {
			log.error("Evaluation {} failed unexpectedly: {}", evaluationId, e.toString());
			fail(evaluation, new TaskError("INTERNAL_ERROR", "Something went wrong during the evaluation. Please retry."));
		}
	}

	/** The name from the CV profile, or the file name without its extension. */
	static String candidateName(Cv cv, String fileName) {
		String name = cv.getProfile() == null ? null : Texts.clean(cv.getProfile().name(), 100);
		if (name != null && !name.isBlank()) {
			return name;
		}
		return fileName == null ? "Candidate" : fileName.replaceFirst("\\.[^.]+$", "");
	}

	private void fail(Evaluation evaluation, TaskError error) {
		states.fail(FIELD, evaluation.getId(), error);
		notify(evaluation, TaskStatus.FAILED, error);
	}

	private void notify(Evaluation evaluation, TaskStatus status, TaskError error) {
		notifier.notifyUser(evaluation.getRecruiterId(),
				StatusEvent.of("EVALUATION", evaluation.getId(), status, evaluation.getJobId(), error));
	}

	private static Query byId(String id) {
		return Query.query(Criteria.where("_id").is(id));
	}
}
