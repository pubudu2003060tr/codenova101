package com.codenova.backend.comparison;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.job.JobEnums.Importance;
import com.codenova.backend.job.Requirement;
import com.codenova.backend.matching.Match.MatchStatus;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A side-by-side comparison of 2-5 evaluated candidates for one job. The matrix, ranking and recommended candidate
 * are calculated by code when it is created; the model only writes the explanation, so {@code status} covers only
 * the explanation. It is a snapshot: later changes to the evaluations do not change it.
 */
@Data
@Document("comparisons")
public class Comparison {

	public static final String NOTICE = "Advisory only. Coverage reflects CV evidence, not ability. "
			+ "The hiring decision stays with the recruiter.";

	@Id
	private String id;
	@Indexed
	private String jobId;
	private String companyId;
	private String recruiterId;
	private List<String> evaluationIds = new ArrayList<>();
	private int requirementsVersion;
	private List<Requirement> requirements = new ArrayList<>();
	private List<Candidate> candidates = new ArrayList<>();
	private List<Row> matrix = new ArrayList<>();
	private Recommendation recommendation;
	private String summary;
	private List<String> similarities = new ArrayList<>();
	private List<String> differences = new ArrayList<>();
	private List<String> tradeOffs = new ArrayList<>();
	private List<String> pointsToVerify = new ArrayList<>();
	private TaskStatus status;
	private TaskError error;
	private Instant createdAt;
	private Instant updatedAt;

	/** @param rank 1 is the highest; candidates with equal results share a rank */
	public record Candidate(String evaluationId, String name, int coverage, int rank, int requiredMatched,
			int requiredPartial, int requiredTotal) {
	}

	public record Row(String requirementId, String name, Importance importance, List<Cell> cells) {
	}

	public record Cell(String evaluationId, MatchStatus status, String evidence) {
	}

	/**
	 * The candidate with the highest evidence coverage, chosen by code.
	 *
	 * @param tied true when another candidate has exactly the same results
	 * @param reasoning written by the model; null until the explanation is completed
	 */
	public record Recommendation(String evaluationId, String name, boolean tied, String reasoning) {
	}
}
