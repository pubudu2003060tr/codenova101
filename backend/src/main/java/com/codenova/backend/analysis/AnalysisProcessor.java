package com.codenova.backend.analysis;

import com.codenova.backend.ai.LlmException;
import com.codenova.backend.analysis.InsightsGenerator.Insights;
import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.cv.CvProfileService;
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
 * Runs a gap analysis: CV profile and job requirements (reused or created), requirement matching with evidence
 * checks, score, then insights. Matches are saved as soon as they exist, so a retry after a failed insights step
 * does not repeat the matching.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AnalysisProcessor implements TaskHandler {

	public static final TaskField FIELD = TaskField.of(Analysis.class);

	private final MongoTemplate mongo;
	private final TaskStateStore states;
	private final CvProfileService cvProfiles;
	private final JobRequirementsService jobRequirements;
	private final RequirementMatcher matcher;
	private final InsightsGenerator insightsGenerator;
	private final RealtimeNotifier notifier;

	@Override
	public TaskType type() {
		return TaskType.ANALYSIS;
	}

	@Override
	public void handle(String analysisId) {
		if (!states.transition(FIELD, analysisId, TaskStatus.PROCESSING, TaskStatus.PENDING)) {
			return;
		}
		Analysis analysis = mongo.findById(analysisId, Analysis.class);
		if (analysis == null) {
			return;
		}
		notify(analysis, TaskStatus.PROCESSING, null);
		try {
			Cv cv = cvProfiles.ensureProfile(analysis.getCvId());
			Job job = jobRequirements.ensureRequirements(analysis.getJobId());
			List<Match> matches = analysis.getMatches();
			if (matches == null || !Objects.equals(analysis.getRequirementsVersion(), job.getRequirementsVersion())) {
				matches = matcher.match(job.getRequirements(), cv.getText());
				mongo.updateFirst(byId(analysisId), new Update().set("matches", matches)
						.set("score", Score.of(matches)).set("requirementsVersion", job.getRequirementsVersion())
						.set("updatedAt", Instant.now()), Analysis.class);
			}
			Insights insights = insightsGenerator.generate(job.getTitle(), cv.getProfile(), matches);
			mongo.updateFirst(byId(analysisId), new Update()
					.set("strengths", insights.strengths()).set("improvements", insights.improvements())
					.set("recommendations", insights.recommendations()).set("cvSuggestions", insights.cvSuggestions())
					.set("status", TaskStatus.COMPLETED.name()).unset("error").set("updatedAt", Instant.now()),
					Analysis.class);
			notify(analysis, TaskStatus.COMPLETED, null);
		}
		catch (PrerequisiteException e) {
			fail(analysis, e.getError());
		}
		catch (LlmException e) {
			fail(analysis, e.toTaskError());
		}
		catch (RuntimeException e) {
			log.error("Analysis {} failed unexpectedly: {}", analysisId, e.toString());
			fail(analysis, new TaskError("INTERNAL_ERROR", "Something went wrong during the analysis. Please retry."));
		}
	}

	private void fail(Analysis analysis, TaskError error) {
		states.fail(FIELD, analysis.getId(), error);
		notify(analysis, TaskStatus.FAILED, error);
	}

	private void notify(Analysis analysis, TaskStatus status, TaskError error) {
		notifier.notifyUser(analysis.getApplicantId(), StatusEvent.of("ANALYSIS", analysis.getId(), status, null, error));
	}

	private static Query byId(String id) {
		return Query.query(Criteria.where("_id").is(id));
	}
}
