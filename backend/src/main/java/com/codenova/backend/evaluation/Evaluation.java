package com.codenova.backend.evaluation;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.matching.Match;
import com.codenova.backend.matching.Score;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/** A recruiter's evaluation of one candidate CV against one company job. One evaluation exists per job and CV. */
@Data
@Document("evaluations")
@CompoundIndex(name = "job_cv", def = "{'jobId': 1, 'cvId': 1}", unique = true)
public class Evaluation {

	public enum Source {
		APPLICATION, DIRECT_UPLOAD
	}

	@Id
	private String id;
	@Indexed
	private String jobId;
	private String companyId;
	/** The recruiter who owns the job; only this user can see the evaluation. */
	private String recruiterId;
	private String cvId;
	private Source source;
	private String applicationId;
	/** From the CV profile once extracted; the file name until then. */
	private String candidateName;
	private String fileName;
	/** The job requirements version the matches were built on. */
	private Integer requirementsVersion;
	private List<Match> matches;
	private Score score;
	private List<String> strengths = new ArrayList<>();
	private List<String> pointsToVerify = new ArrayList<>();
	/** Questions that target the points to verify; generated with the strengths. */
	private List<String> interviewQuestions = new ArrayList<>();
	private TaskStatus status;
	private TaskError error;
	private Instant createdAt;
	private Instant updatedAt;
}
