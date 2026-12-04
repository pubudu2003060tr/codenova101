package com.codenova.backend.job;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.job.JobEnums.EmploymentType;
import com.codenova.backend.job.JobEnums.JobSource;
import com.codenova.backend.job.JobEnums.JobStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.CompoundIndexes;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A job vacancy (source COMPANY) or a private job description an applicant pasted (source CUSTOM). Requirements are
 * extracted once per version of the job text and reused by every analysis and evaluation.
 */
@Data
@Document("jobs")
@CompoundIndexes({
		@CompoundIndex(name = "company_status", def = "{'companyId': 1, 'status': 1}"),
		@CompoundIndex(name = "custom_owner_hash", def = "{'ownerId': 1, 'source': 1, 'contentHash': 1}") })
public class Job {

	@Id
	private String id;
	private JobSource source;
	/** The recruiter for COMPANY jobs, the applicant for CUSTOM jobs. */
	private String ownerId;
	private String companyId;
	private String companyName;
	private String title;
	private String description;
	private String responsibilities;
	private List<String> requiredSkills = new ArrayList<>();
	private List<String> preferredSkills = new ArrayList<>();
	private String qualifications;
	private String experience;
	private EmploymentType employmentType;
	private String location;
	private String category;
	private LocalDate deadline;
	private JobStatus status;
	private Instant publishedAt;
	/** Used to reuse a CUSTOM job when the same text is analysed again. */
	private String contentHash;

	private List<Requirement> requirements = new ArrayList<>();
	private TaskStatus requirementsStatus;
	private TaskError requirementsError;
	/** Increases whenever the job text changes; results built on an older version are outdated. */
	private int requirementsVersion;

	/** Related skill requirements for the knowledge graph (company jobs only). Optional: empty when not built. */
	private List<SkillRelation> skillRelations = new ArrayList<>();
	/** The requirements version the relations were built for (or are being built for); null when never tried. */
	private Integer skillRelationsVersion;

	private Instant createdAt;
	private Instant updatedAt;
}
