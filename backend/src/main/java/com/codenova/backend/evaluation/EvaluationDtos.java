package com.codenova.backend.evaluation;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.cv.CandidateProfile;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.cv.SecurityFlag;
import com.codenova.backend.cv.TimelineFlag;
import com.codenova.backend.evaluation.Evaluation.Source;
import com.codenova.backend.job.Job;
import com.codenova.backend.matching.Match;
import com.codenova.backend.matching.Score;
import java.time.Instant;
import java.util.List;
import java.util.Objects;

/** Response shapes for candidate evaluations. */
public final class EvaluationDtos {

	private EvaluationDtos() {
	}

	public record EvaluationResponse(String id, String jobId, TaskStatus status, TaskError error, Source source,
			String applicationId, String candidateName, String fileName, boolean textTruncated,
			CandidateProfile profile, Score score, List<Match> matches, List<String> strengths,
			List<String> pointsToVerify, List<String> interviewQuestions, List<SecurityFlag> securityFlags,
			List<TimelineFlag> timelineFlags, boolean outdated, Instant createdAt, Instant updatedAt) {

		/** @param cv the CV without its file and text, or null if it is gone */
		public static EvaluationResponse from(Evaluation e, Cv cv, Job job) {
			return new EvaluationResponse(e.getId(), e.getJobId(), e.getStatus(), e.getError(), e.getSource(),
					e.getApplicationId(), e.getCandidateName(), e.getFileName(), cv != null && cv.isTextTruncated(),
					cv == null ? null : cv.getProfile(), e.getScore(), orEmpty(e.getMatches()), orEmpty(e.getStrengths()),
					orEmpty(e.getPointsToVerify()), orEmpty(e.getInterviewQuestions()),
					cv == null ? List.of() : orEmpty(cv.getSecurityFlags()),
					cv == null ? List.of() : orEmpty(cv.getTimelineFlags()), isOutdated(e, job), e.getCreatedAt(),
					e.getUpdatedAt());
		}
	}

	/** A file that was not accepted, with the reason. The other files in the same upload are not affected. */
	public record RejectedFile(String fileName, String code, String message) {
	}

	public record UploadResult(List<EvaluationResponse> accepted, List<RejectedFile> rejected) {
	}

	/** A completed evaluation built on older job requirements than the job has now. */
	public static boolean isOutdated(Evaluation e, Job job) {
		return e.getStatus() == TaskStatus.COMPLETED && job != null && e.getRequirementsVersion() != null
				&& !Objects.equals(e.getRequirementsVersion(), job.getRequirementsVersion());
	}

	private static <T> List<T> orEmpty(List<T> list) {
		return list == null ? List.of() : list;
	}
}
