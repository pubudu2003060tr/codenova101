package com.codenova.backend.analysis;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.matching.Match;
import com.codenova.backend.matching.Score;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class AnalysisDtos {

	private AnalysisDtos() {
	}

	/** Exactly one of {@code jobId} and {@code customJob} must be given. */
	public record CreateAnalysisRequest(@NotBlank String cvId, String jobId, @Valid CustomJob customJob) {
	}

	public record CustomJob(
			@NotBlank @Size(max = 150) String title,
			@NotBlank @Size(min = 50, max = 20000, message = "must be between 50 and 20000 characters") String description) {
	}

	public record CvSummary(String id, String fileName) {
	}

	public record JobSummary(String id, String title, String companyName, boolean custom) {
	}

	public record AnalysisResponse(String id, TaskStatus status, TaskError error, Instant createdAt, CvSummary cv,
			JobSummary job, Score score, List<Match> matches, List<String> strengths, List<String> improvements,
			List<String> recommendations, List<String> cvSuggestions, boolean outdated) {
	}
}
