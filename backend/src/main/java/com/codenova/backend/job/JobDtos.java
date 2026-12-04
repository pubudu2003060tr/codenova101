package com.codenova.backend.job;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.company.CompanyDtos.CompanySummary;
import com.codenova.backend.job.JobEnums.EmploymentType;
import com.codenova.backend.job.JobEnums.JobStatus;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Request and response shapes for company jobs. */
public final class JobDtos {

	private JobDtos() {
	}

	public record JobRequest(
			@NotBlank @Size(max = 150) String title,
			@NotBlank @Size(min = 50, max = 20000) String description,
			@Size(max = 5000) String responsibilities,
			@Size(max = 30) List<@NotBlank @Size(max = 80) String> requiredSkills,
			@Size(max = 30) List<@NotBlank @Size(max = 80) String> preferredSkills,
			@Size(max = 2000) String qualifications,
			@Size(max = 200) String experience,
			EmploymentType employmentType,
			@Size(max = 150) String location,
			@Size(max = 100) String category,
			@FutureOrPresent LocalDate deadline) {
	}

	public record JobResponse(String id, String title, String description, String responsibilities,
			List<String> requiredSkills, List<String> preferredSkills, String qualifications, String experience,
			EmploymentType employmentType, String location, String category, LocalDate deadline, JobStatus status,
			Instant publishedAt, CompanySummary company, TaskStatus requirementsStatus, TaskError requirementsError,
			int requirementsVersion, List<Requirement> requirements, Long applicationCount, Long candidateCount,
			Instant createdAt, Instant updatedAt) {

		/** Counts are null where they are not shown (for example on public pages). */
		public static JobResponse from(Job j, CompanySummary company, Long applicationCount, Long candidateCount) {
			return new JobResponse(j.getId(), j.getTitle(), j.getDescription(), j.getResponsibilities(),
					orEmpty(j.getRequiredSkills()), orEmpty(j.getPreferredSkills()), j.getQualifications(),
					j.getExperience(), j.getEmploymentType(), j.getLocation(), j.getCategory(), j.getDeadline(),
					j.getStatus(), j.getPublishedAt(), company, j.getRequirementsStatus(), j.getRequirementsError(),
					j.getRequirementsVersion(), orEmpty(j.getRequirements()), applicationCount, candidateCount,
					j.getCreatedAt(), j.getUpdatedAt());
		}

		private static <T> List<T> orEmpty(List<T> list) {
			return list == null ? List.of() : list;
		}
	}
}
