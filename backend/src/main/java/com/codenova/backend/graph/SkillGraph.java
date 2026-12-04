package com.codenova.backend.graph;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/** A skill knowledge graph for one job, shaped for Cytoscape.js. Fields that do not apply to a node are left out. */
public record SkillGraph(String jobId, List<Node> nodes, List<Edge> edges) {

	public enum NodeType {
		JOB, CANDIDATE, SKILL, DOMAIN, QUALIFICATION
	}

	public enum EdgeType {
		REQUIRES_SKILL, PREFERS_SKILL, HAS_DEMONSTRATED_SKILL, BELONGS_TO_DOMAIN, HAS_QUALIFICATION,
		REQUIRES_QUALIFICATION, RELATED_TO
	}

	/** COVERED: wanted by the job and shown by a candidate. MISSING: wanted, shown by nobody. EXTRA: not wanted. */
	public enum Coverage {
		COVERED, MISSING, EXTRA
	}

	/**
	 * @param score candidate nodes: evidence coverage in percent
	 * @param coverage skill and qualification nodes
	 * @param demonstratedBy skill and qualification nodes: number of candidates who show it
	 * @param importance nodes that come from a job requirement: REQUIRED or PREFERRED
	 */
	@JsonInclude(JsonInclude.Include.NON_NULL)
	public record Node(String id, NodeType type, String label, Integer score, Coverage coverage,
			Integer demonstratedBy, String importance, String requirementId) {
	}

	/**
	 * @param strength HAS_* edges: MATCHED or PARTIALLY_MATCHED; null for skills that are not job requirements
	 * @param reason RELATED_TO edges: why the two skills are related (from the model)
	 */
	@JsonInclude(JsonInclude.Include.NON_NULL)
	public record Edge(String id, String source, String target, EdgeType type, String evidence, String strength,
			String reason) {
	}
}
