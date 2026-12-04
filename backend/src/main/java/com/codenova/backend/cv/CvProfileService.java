package com.codenova.backend.cv;

import com.codenova.backend.ai.LlmException;
import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.realtime.RealtimeNotifier;
import com.codenova.backend.realtime.StatusEvent;
import com.codenova.backend.task.Prerequisites;
import com.codenova.backend.task.TaskHandler;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskStateStore.TaskField;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/** Builds the structured profile of a CV. Runs as a queued task, or in place when another task needs the profile. */
@Slf4j
@Service
@RequiredArgsConstructor
public class CvProfileService implements TaskHandler {

	public static final TaskField FIELD = TaskField.of(Cv.class);

	private final MongoTemplate mongo;
	private final TaskStateStore states;
	private final CvProfileExtractor extractor;
	private final TimelineChecker timelineChecker;
	private final RealtimeNotifier notifier;

	@Override
	public TaskType type() {
		return TaskType.CV_PROFILE;
	}

	@Override
	public void handle(String cvId) {
		if (states.transition(FIELD, cvId, TaskStatus.PROCESSING, TaskStatus.PENDING)) {
			process(cvId);
		}
	}

	/** Returns the CV with a completed profile, processing it first if needed. */
	public Cv ensureProfile(String cvId) {
		return Prerequisites.ensure("CV", () -> loadWithText(cvId), Cv::getStatus, Cv::getError,
				() -> states.transition(FIELD, cvId, TaskStatus.PROCESSING, TaskStatus.PENDING, TaskStatus.FAILED),
				() -> process(cvId));
	}

	/** Expects the CV to be claimed (PROCESSING). Always ends in COMPLETED or FAILED. */
	private void process(String cvId) {
		Optional<Cv> found = loadWithText(cvId);
		if (found.isEmpty()) {
			return;
		}
		Cv cv = found.get();
		notify(cv, TaskStatus.PROCESSING, null);
		try {
			CandidateProfile profile = extractor.extract(cv.getText());
			List<TimelineFlag> timeline = timelineChecker.check(profile.experience(), YearMonth.now());
			mongo.updateFirst(Query.query(Criteria.where("_id").is(cvId)),
					new Update().set("profile", profile).set("timelineFlags", timeline)
							.set("status", TaskStatus.COMPLETED.name()).unset("error").set("updatedAt", Instant.now()),
					Cv.class);
			notify(cv, TaskStatus.COMPLETED, null);
		}
		catch (LlmException e) {
			fail(cv, e.toTaskError());
		}
		catch (RuntimeException e) {
			log.error("CV profile failed unexpectedly for {}: {}", cvId, e.toString());
			fail(cv, new TaskError("INTERNAL_ERROR", "Something went wrong while reading the CV. Please retry."));
		}
	}

	private void fail(Cv cv, TaskError error) {
		states.fail(FIELD, cv.getId(), error);
		notify(cv, TaskStatus.FAILED, error);
	}

	private void notify(Cv cv, TaskStatus status, TaskError error) {
		notifier.notifyUser(cv.getOwnerId(), StatusEvent.of("CV", cv.getId(), status, cv.getJobId(), error));
	}

	/** Loads the CV without the original file bytes. */
	private Optional<Cv> loadWithText(String cvId) {
		Query query = Query.query(Criteria.where("_id").is(cvId));
		query.fields().exclude("file");
		return Optional.ofNullable(mongo.findOne(query, Cv.class));
	}
}
