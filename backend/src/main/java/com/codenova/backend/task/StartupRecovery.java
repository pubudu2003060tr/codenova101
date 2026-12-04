package com.codenova.backend.task;

import com.codenova.backend.analysis.AnalysisProcessor;
import com.codenova.backend.comparison.ComparisonService;
import com.codenova.backend.common.TaskError;
import com.codenova.backend.cv.CvProfileService;
import com.codenova.backend.evaluation.EvaluationProcessor;
import com.codenova.backend.job.JobRequirementsService;
import com.codenova.backend.notification.EmailSender;
import com.codenova.backend.roadmap.RoadmapService;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.stereotype.Component;

/**
 * Work that was PROCESSING when the application stopped can never finish. On startup, before the queue listeners
 * begin, it is marked FAILED so the user sees a clear message and can retry.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StartupRecovery implements SmartInitializingSingleton {

	private static final TaskError INTERRUPTED = new TaskError("INTERRUPTED",
			"Processing was interrupted by a server restart. Please retry.");

	private final TaskStateStore states;

	@Override
	public void afterSingletonsInstantiated() {
		Instant startedAt = Instant.now();
		for (TaskStateStore.TaskField field : List.of(CvProfileService.FIELD, JobRequirementsService.FIELD,
				AnalysisProcessor.FIELD, RoadmapService.FIELD, EvaluationProcessor.FIELD, ComparisonService.FIELD,
				EmailSender.FIELD)) {
			long count = states.failInterrupted(field, startedAt, INTERRUPTED);
			if (count > 0) {
				log.warn("Marked {} interrupted {} item(s) as FAILED", count, field.type().getSimpleName());
			}
		}
	}
}
