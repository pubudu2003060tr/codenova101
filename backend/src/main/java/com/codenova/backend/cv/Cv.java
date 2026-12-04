package com.codenova.backend.cv;

import com.codenova.backend.auth.Role;
import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * An uploaded CV. Applicants own their CVs ({@code jobId} is null). Recruiters' direct uploads belong to one job
 * ({@code jobId} is set). The same file cannot be uploaded twice to the same place.
 */
@Data
@Document("cvs")
@CompoundIndex(name = "owner_job_hash", def = "{'ownerId': 1, 'jobId': 1, 'contentHash': 1}", unique = true)
public class Cv {

	@Id
	private String id;
	@Indexed
	private String ownerId;
	private Role ownerRole;
	private String jobId;
	private String fileName;
	private String contentType;
	private String contentHash;
	private byte[] file;
	/** Extracted text after the injection shield; this is what the model sees. */
	private String text;
	private boolean textTruncated;
	private CandidateProfile profile;
	private List<SecurityFlag> securityFlags = new ArrayList<>();
	private List<TimelineFlag> timelineFlags = new ArrayList<>();
	private TaskStatus status;
	private TaskError error;
	private Instant uploadedAt;
	private Instant updatedAt;
}
