package com.codenova.backend.cv;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import java.time.Instant;
import java.util.List;

public record CvResponse(String id, String fileName, Instant uploadedAt, TaskStatus status, TaskError error,
		boolean textTruncated, CandidateProfile profile, List<SecurityFlag> securityFlags,
		List<TimelineFlag> timelineFlags) {

	public static CvResponse from(Cv cv) {
		return new CvResponse(cv.getId(), cv.getFileName(), cv.getUploadedAt(), cv.getStatus(), cv.getError(),
				cv.isTextTruncated(), cv.getProfile(), orEmpty(cv.getSecurityFlags()), orEmpty(cv.getTimelineFlags()));
	}

	private static <T> List<T> orEmpty(List<T> list) {
		return list == null ? List.of() : list;
	}
}
