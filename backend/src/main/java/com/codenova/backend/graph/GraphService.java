package com.codenova.backend.graph;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.cv.CandidateProfile;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.evaluation.Evaluation;
import com.codenova.backend.evaluation.EvaluationService;
import com.codenova.backend.graph.SkillGraph.Coverage;
import com.codenova.backend.graph.SkillGraph.Edge;
import com.codenova.backend.graph.SkillGraph.EdgeType;
import com.codenova.backend.graph.SkillGraph.Node;
import com.codenova.backend.graph.SkillGraph.NodeType;
import com.codenova.backend.job.Job;
import com.codenova.backend.job.JobEnums.Importance;
import com.codenova.backend.job.JobEnums.RequirementCategory;
import com.codenova.backend.job.RecruiterJobService;
import com.codenova.backend.job.Requirement;
import com.codenova.backend.job.SkillRelation;
import com.codenova.backend.matching.Match;
import com.codenova.backend.matching.Match.MatchStatus;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * Builds the skill knowledge graph of a job from validated data, by code and on each request. No graph database and
 * no model call here: requirements give the job's skills and qualifications, stored skill relations give RELATED_TO
 * edges, evaluations give what each candidate demonstrated (matched requirements with evidence, plus other verified
 * profile skills).
 */
@Service
@RequiredArgsConstructor
public class GraphService {

	/** Keeps the graph readable: other profile skills shown per candidate. */
	static final int MAX_EXTRA_SKILLS_PER_CANDIDATE = 12;

	private final RecruiterJobService jobs;
	private final EvaluationService evaluations;
	private final SkillRelationsService relations;

	public SkillGraph build(AuthUser caller, String jobId, List<String> evaluationIds) {
		Job job = jobs.findOwn(caller, jobId);
		// Jobs created before skill relations existed get them now; the page reloads when they are saved.
		relations.requestIfMissing(job);
		// Only evaluations built on the job's current requirements fit the requirement nodes.
		List<Evaluation> current = evaluations.findCompletedForJob(jobId, evaluationIds).stream()
				.filter(e -> Objects.equals(e.getRequirementsVersion(), job.getRequirementsVersion()))
				.toList();
		Map<String, Cv> cvs = evaluations.cvsWithoutFile(current.stream().map(Evaluation::getCvId).toList());
		return new Builder(job).build(current, cvs);
	}

	/** One graph build. Nodes and edges are kept in insertion order so the layout is stable between requests. */
	private static final class Builder {

		private final Job job;
		private final String jobNode;
		private final Map<String, Node> nodes = new LinkedHashMap<>();
		private final Map<String, Edge> edges = new LinkedHashMap<>();
		private final Map<String, String> nodeByRequirement = new HashMap<>();
		private final Map<String, Set<String>> candidatesByNode = new HashMap<>();

		Builder(Job job) {
			this.job = job;
			this.jobNode = "job:" + job.getId();
		}

		SkillGraph build(List<Evaluation> evaluations, Map<String, Cv> cvs) {
			nodes.put(jobNode, new Node(jobNode, NodeType.JOB, job.getTitle(), null, null, null, null, null));
			for (Requirement requirement : job.getRequirements()) {
				addRequirement(requirement);
			}
			addSkillRelations();
			for (Evaluation evaluation : evaluations) {
				Cv cv = cvs.get(evaluation.getCvId());
				addCandidate(evaluation, cv == null ? null : cv.getProfile());
			}
			List<Node> result = new ArrayList<>();
			for (Node node : nodes.values()) {
				result.add(withCoverage(node));
			}
			return new SkillGraph(job.getId(), result, new ArrayList<>(edges.values()));
		}

		/** Skills and qualifications the job asks for. Experience requirements (such as "2+ years") are not nodes. */
		private void addRequirement(Requirement r) {
			boolean skill = r.category() == RequirementCategory.SKILL;
			boolean qualification = r.category() == RequirementCategory.EDUCATION
					|| r.category() == RequirementCategory.CERTIFICATION;
			if (!skill && !qualification) {
				return;
			}
			String key = SkillNames.key(r.name());
			if (key.isEmpty()) {
				return;
			}
			String id = (skill ? "skill:" : "qual:") + key;
			nodes.putIfAbsent(id, new Node(id, skill ? NodeType.SKILL : NodeType.QUALIFICATION, r.name(), null, null,
					null, r.importance().name(), r.id()));
			nodeByRequirement.put(r.id(), id);
			EdgeType type = !skill ? EdgeType.REQUIRES_QUALIFICATION
					: r.importance() == Importance.REQUIRED ? EdgeType.REQUIRES_SKILL : EdgeType.PREFERS_SKILL;
			addEdge(jobNode, id, type, null, null);
			if (skill) {
				addDomain(id, r.domain());
			}
		}

		/**
		 * RELATED_TO edges between the job's skills, from the stored relations of the current requirements version.
		 * Both ends must be skill nodes in this graph; two requirements that normalise to one node are not linked.
		 */
		private void addSkillRelations() {
			if (!Objects.equals(job.getSkillRelationsVersion(), job.getRequirementsVersion())
					|| job.getSkillRelations() == null) {
				return;
			}
			for (SkillRelation r : job.getSkillRelations()) {
				String from = nodeByRequirement.get(r.from());
				String to = nodeByRequirement.get(r.to());
				if (from != null && to != null && !from.equals(to) && from.startsWith("skill:") && to.startsWith("skill:")
						&& !edges.containsKey(to + "|" + from + "|" + EdgeType.RELATED_TO)) {
					addEdge(from, to, EdgeType.RELATED_TO, null, null, r.reason());
				}
			}
		}

		private void addCandidate(Evaluation e, CandidateProfile profile) {
			String candidate = "cand:" + e.getId();
			nodes.put(candidate, new Node(candidate, NodeType.CANDIDATE, e.getCandidateName(),
					e.getScore() == null ? null : e.getScore().coverage(), null, null, null, null));
			List<String> demonstratedRequirementNames = new ArrayList<>();
			for (Match m : e.getMatches() == null ? List.<Match>of() : e.getMatches()) {
				boolean shown = m.status() == MatchStatus.MATCHED || m.status() == MatchStatus.PARTIALLY_MATCHED;
				String target = nodeByRequirement.get(m.requirementId());
				if (!shown) {
					continue;
				}
				demonstratedRequirementNames.add(m.name());
				if (target == null) {
					continue;
				}
				EdgeType type = target.startsWith("qual:") ? EdgeType.HAS_QUALIFICATION : EdgeType.HAS_DEMONSTRATED_SKILL;
				addEdge(candidate, target, type, m.evidence(), m.status().name());
				candidatesByNode.computeIfAbsent(target, k -> new HashSet<>()).add(candidate);
			}
			if (profile == null || profile.skills() == null) {
				return;
			}
			int extras = 0;
			for (CandidateProfile.Skill s : profile.skills()) {
				String key = SkillNames.key(s.name());
				String id = "skill:" + key;
				// Requirement skills are decided by the matches; a skill already inside a demonstrated requirement
				// (such as MySQL in "SQL databases (MySQL or PostgreSQL)") is not shown twice.
				if (key.isEmpty() || nodeByRequirement.containsValue(id)
						|| demonstratedRequirementNames.stream().anyMatch(name -> SkillNames.appearsIn(key, name))) {
					continue;
				}
				if (extras >= MAX_EXTRA_SKILLS_PER_CANDIDATE) {
					break;
				}
				extras++;
				nodes.putIfAbsent(id, new Node(id, NodeType.SKILL, s.name(), null, null, null, null, null));
				addEdge(candidate, id, EdgeType.HAS_DEMONSTRATED_SKILL, s.evidence(), null);
				candidatesByNode.computeIfAbsent(id, k -> new HashSet<>()).add(candidate);
				addDomain(id, s.domain());
			}
		}

		private void addDomain(String skillNode, String domain) {
			String key = SkillNames.key(domain);
			if (key.isEmpty()) {
				return;
			}
			String id = "domain:" + key;
			nodes.putIfAbsent(id, new Node(id, NodeType.DOMAIN, domain.strip(), null, null, null, null, null));
			addEdge(skillNode, id, EdgeType.BELONGS_TO_DOMAIN, null, null);
		}

		private void addEdge(String source, String target, EdgeType type, String evidence, String strength) {
			addEdge(source, target, type, evidence, strength, null);
		}

		private void addEdge(String source, String target, EdgeType type, String evidence, String strength,
				String reason) {
			String key = source + "|" + target + "|" + type;
			if (!edges.containsKey(key)) {
				edges.put(key, new Edge("e" + (edges.size() + 1), source, target, type, evidence, strength, reason));
			}
		}

		private Node withCoverage(Node node) {
			if (node.type() != NodeType.SKILL && node.type() != NodeType.QUALIFICATION) {
				return node;
			}
			int count = candidatesByNode.getOrDefault(node.id(), Set.of()).size();
			Coverage coverage = node.requirementId() == null ? Coverage.EXTRA
					: count > 0 ? Coverage.COVERED : Coverage.MISSING;
			return new Node(node.id(), node.type(), node.label(), null, coverage, count, node.importance(),
					node.requirementId());
		}
	}
}
