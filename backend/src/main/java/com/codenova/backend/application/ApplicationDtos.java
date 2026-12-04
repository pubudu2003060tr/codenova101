package com.codenova.backend.application;

import com.codenova.backend.application.Application.Status;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.job.JobEnums.JobStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;

/** Request and response shapes for applications. */
public final class ApplicationDtos {

	private ApplicationDtos() {
	}

	public record ApplyRequest(@NotBlank String jobId, @NotBlank String cvId) {
	}

	public record StatusRequest(@NotNull Status status) {
	}

	public record JobInfo(String id, String title, String companyName, JobStatus status) {
	}

	public record CvInfo(String id, String fileName) {
	}

	/** What the applicant sees. */
	public record ApplicationResponse(String id, Status status, Instant appliedAt, Instant updatedAt, JobInfo job,
			CvInfo cv) {
	}

	public record ApplicantInfo(String id, String name, String email, String title, String phone, List<String> links) {
	}

	/** What the recruiter sees for one application. */
	public record RecruiterApplicationResponse(String id, Status status, Instant appliedAt, Instant updatedAt,
			ApplicantInfo applicant, CvInfo cv, String evaluationId, TaskStatus evaluationStatus, Integer coverage) {
	}
}
