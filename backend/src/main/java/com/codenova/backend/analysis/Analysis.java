package com.codenova.backend.analysis;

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

/** An applicant's private gap analysis of one CV against one job. One analysis exists per CV and job. */
@Data
@Document("analyses")
@CompoundIndex(name = "cv_job", def = "{'cvId': 1, 'jobId': 1}", unique = true)
public class Analysis {

	@Id
	private String id;
	@Indexed
	private String applicantId;
	private String cvId;
	private String jobId;
	/** The job requirements version the matches were built on. */
	private Integer requirementsVersion;
	private List<Match> matches;
	private Score score;
	private List<String> strengths = new ArrayList<>();
	private List<String> improvements = new ArrayList<>();
	private List<String> recommendations = new ArrayList<>();
	private List<String> cvSuggestions = new ArrayList<>();
	private TaskStatus status;
	private TaskError error;
	private Instant createdAt;
	private Instant updatedAt;
}
