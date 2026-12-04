package com.codenova.backend.application;

import java.time.Instant;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * An applicant's application to a company job. One per applicant and job. Nothing is copied: the recruiter's
 * evaluation points to the applicant's CV, and access to that CV is granted through this application.
 */
@Data
@Document("applications")
@CompoundIndex(name = "job_applicant", def = "{'jobId': 1, 'applicantId': 1}", unique = true)
public class Application {

	public enum Status {
		SUBMITTED, UNDER_REVIEW, SHORTLISTED, REJECTED, ACCEPTED
	}

	@Id
	private String id;
	private String jobId;
	private String companyId;
	/** The recruiter who owns the job. */
	@Indexed
	private String recruiterId;
	@Indexed
	private String applicantId;
	@Indexed
	private String cvId;
	private String evaluationId;
	private Status status;
	private Instant appliedAt;
	private Instant updatedAt;
}
