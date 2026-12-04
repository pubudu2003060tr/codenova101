package com.codenova.backend.roadmap;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.enumOf;
import static com.codenova.backend.ai.Schemas.integer;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.common.Texts;
import com.codenova.backend.job.JobEnums.Importance;
import com.codenova.backend.matching.Match;
import com.codenova.backend.matching.Match.MatchStatus;
import com.codenova.backend.roadmap.Roadmap.Milestone;
import com.codenova.backend.roadmap.Roadmap.Project;
import com.codenova.backend.roadmap.Roadmap.Skill;
import com.codenova.backend.roadmap.Roadmap.SkillKind;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * AI operation: a time-bound learning roadmap from the validated gaps of an analysis. It includes 1 or 2 portfolio
 * projects that close several gaps at once. Works from structured results only.
 */
@Component
@RequiredArgsConstructor
public class RoadmapGenerator {

	/** Required gaps must all be covered when there are at most this many; beyond that the model may prioritise. */
	private static final int MAX_REQUIRED_GAPS_TO_ENFORCE = 8;
	/** Used when the applicant gives no hours per week; the prompt says the same. */
	static final int DEFAULT_HOURS_PER_WEEK = 8;
	private static final double WORKLOAD_TOLERANCE = 1.25;

	private static final String SYSTEM = """
			You create a personalised, time-bound learning roadmap for a job applicant from their gap analysis.
			- Cover REQUIRED gaps before PREFERRED ones. Do not teach what the applicant already has; build on their strengths.
			- milestones: consecutive periods inside the timeframe, in weeks. Each has a title, startWeek, endWeek, a \
			two-sentence summary of what the stage achieves, the requirementIds it addresses, prerequisites, practical \
			exercises, expected outcomes and a checkpoint that shows the milestone is done.
			- skills: the detailed plan of each milestone, 3 to 6 skills. Each skill has a short name, why: one sentence \
			on why this job needs it, kind: CORE when it closes a gap or OPTIONAL for a useful extra or alternative, \
			subtopics: 4 to 8 concrete things to learn in order (specific concepts, commands, APIs or techniques, not \
			vague words like "basics"), and practice: one hands-on task that proves the skill.
			- Be specific to the target job and its technologies. Prefer depth on the gaps over breadth.
			- estimatedHours: the study hours each milestone needs. It must fit the milestone: at most \
			(endWeek - startWeek + 1) x the hours per week. Cut or simplify topics rather than overload a week.
			- projects: 1 or 2 portfolio projects that each close several gaps at once. Each lists the requirementIds it \
			closes, concrete deliverables, and resumeBullet: one honest CV line the applicant can add after finishing it.
			- objectives: 2 to 5 learning objectives.
			- Never promise a job, an interview or any outcome.""";

	private final LlmClient llm;

	public Result generate(String jobTitle, List<Match> matches, int weeks, Integer hoursPerWeek) {
		List<Match> gaps = matches.stream().filter(m -> m.status() != MatchStatus.MATCHED)
				.sorted(Comparator.comparing(Match::importance)).toList();
		List<String> strengths = matches.stream().filter(m -> m.status() == MatchStatus.MATCHED).map(Match::name)
				.toList();
		List<String> ids = matches.stream().map(Match::requirementId).toList();
		Set<String> requiredGapIds = gaps.stream().filter(m -> m.importance() == Importance.REQUIRED)
				.map(Match::requirementId).collect(Collectors.toSet());

		String gapLines = gaps.isEmpty() ? "None. Deepen the existing strengths and add stronger evidence for them."
				: gaps.stream().map(m -> m.requirementId() + " | " + m.importance() + " | " + m.status() + " | " + m.name())
						.collect(Collectors.joining("\n"));
		String user = "Target job: " + jobTitle
				+ "\nTimeframe: " + weeks + " week(s), weeks 1 to " + weeks
				+ "\nMilestones: " + minMilestones(weeks) + " to " + maxMilestones(weeks) + " (about one every 2 to 3 weeks)"
				+ "\nHours per week: " + (hoursPerWeek == null ? "not specified, assume about 8" : hoursPerWeek)
				+ "\nAlready demonstrated: " + (strengths.isEmpty() ? "nothing specific" : String.join(", ", strengths))
				+ "\n\nGaps (id | importance | status | requirement):\n" + gapLines;

		Map<String, Object> schema = object(
				"objectives", array(string()),
				"milestones", array(object("title", string(), "startWeek", integer(), "endWeek", integer(),
						"summary", string(), "requirementIds", array(enumOf(ids.toArray(String[]::new))),
						"skills", array(object("name", string(), "why", string(), "kind", enumOf("CORE", "OPTIONAL"),
								"subtopics", array(string()), "practice", string())),
						"prerequisites", array(string()), "exercises", array(string()), "outcomes", array(string()),
						"checkpoint", string(), "estimatedHours", integer())),
				"projects", array(object("title", string(), "description", string(),
						"closesRequirementIds", array(enumOf(ids.toArray(String[]::new))),
						"deliverables", array(string()), "resumeBullet", string())));

		LlmRequest request = new LlmRequest("roadmap", SYSTEM, user, schema,
				json -> validate(json, weeks, hoursPerWeek == null ? DEFAULT_HOURS_PER_WEEK : hoursPerWeek,
						new HashSet<>(ids), requiredGapIds, !gaps.isEmpty()));
		Result raw = llm.call(request, Result.class);
		return clean(raw);
	}

	static List<String> validate(JsonNode json, int weeks, int hoursPerWeek, Set<String> ids,
			Set<String> requiredGapIds, boolean hasGaps) {
		JsonChecks checks = new JsonChecks();
		checks.stringArray(json, "objectives", "objectives", 1, 8, 400);
		Set<String> covered = new HashSet<>();
		int totalHours = 0;
		JsonNode milestones = checks.array(json, "milestones", "milestones", minMilestones(weeks), maxMilestones(weeks));
		for (int i = 0; i < milestones.size(); i++) {
			JsonNode m = milestones.get(i);
			String path = "milestones[" + i + "]";
			checks.text(m, "title", path + ".title", 200, false);
			checks.integer(m, "startWeek", path + ".startWeek", 1, weeks);
			checks.integer(m, "endWeek", path + ".endWeek", 1, weeks);
			int start = m.path("startWeek").asInt();
			int end = m.path("endWeek").asInt();
			if (start > end) {
				checks.add(path + ".startWeek must not be after endWeek.");
			}
			else if (start >= 1 && end <= weeks) {
				totalHours += checkWorkload(checks, m.path("estimatedHours"), path, start, end, hoursPerWeek);
			}
			checks.text(m, "summary", path + ".summary", 500, false);
			JsonNode skills = checks.array(m, "skills", path + ".skills", 3, 6);
			for (int j = 0; j < skills.size(); j++) {
				JsonNode s = skills.get(j);
				String skillPath = path + ".skills[" + j + "]";
				checks.text(s, "name", skillPath + ".name", 80, false);
				checks.text(s, "why", skillPath + ".why", 300, false);
				checks.oneOf(s, "kind", skillPath + ".kind", List.of("CORE", "OPTIONAL"));
				checks.stringArray(s, "subtopics", skillPath + ".subtopics", 4, 8, 120);
				checks.text(s, "practice", skillPath + ".practice", 300, false);
			}
			checks.text(m, "checkpoint", path + ".checkpoint", 400, false);
			collectIds(checks, m.path("requirementIds"), path + ".requirementIds", ids, covered);
		}
		JsonNode projects = checks.array(json, "projects", "projects", 1, 2);
		for (int i = 0; i < projects.size(); i++) {
			JsonNode p = projects.get(i);
			String path = "projects[" + i + "]";
			checks.text(p, "title", path + ".title", 200, false);
			checks.text(p, "resumeBullet", path + ".resumeBullet", 400, false);
			checks.stringArray(p, "deliverables", path + ".deliverables", 1, 8, 300);
			if (hasGaps && p.path("closesRequirementIds").size() == 0) {
				checks.add(path + ".closesRequirementIds must list the gaps the project closes.");
			}
			collectIds(checks, p.path("closesRequirementIds"), path + ".closesRequirementIds", ids, covered);
		}
		int maxTotal = maxHours(weeks, hoursPerWeek);
		if (totalHours > maxTotal) {
			checks.add("The milestones need " + totalHours + " hours in total, but " + weeks + " week(s) at "
					+ hoursPerWeek + " hours a week allow at most " + maxTotal + ". Reduce the workload.");
		}
		if (requiredGapIds.size() <= MAX_REQUIRED_GAPS_TO_ENFORCE) {
			for (String id : requiredGapIds) {
				if (!covered.contains(id)) {
					checks.add("Required gap " + id + " is not addressed by any milestone or project.");
				}
			}
		}
		return checks.problems();
	}

	/**
	 * A milestone's workload must fit the weeks it spans at the applicant's hours per week, so a roadmap stays
	 * realistic. Returns the valid hours, or 0 when the value is rejected.
	 */
	private static int checkWorkload(JsonChecks checks, JsonNode hours, String path, int start, int end,
			int hoursPerWeek) {
		if (!hours.isIntegralNumber() || hours.asInt() < 1) {
			checks.add(path + ".estimatedHours must be the whole number of study hours the milestone needs.");
			return 0;
		}
		int max = maxHours(end - start + 1, hoursPerWeek);
		if (hours.asInt() > max) {
			checks.add(path + ".estimatedHours is " + hours.asInt() + ", but weeks " + start + " to " + end + " at "
					+ hoursPerWeek + " hours a week allow at most " + max
					+ ". Reduce its topics or spread it over more weeks.");
			return 0;
		}
		return hours.asInt();
	}

	/** At least one milestone per 3 weeks, so a long timeframe is not covered by a few vague stages. */
	static int minMilestones(int weeks) {
		return Math.max(1, Math.min(8, (weeks + 2) / 3));
	}

	static int maxMilestones(int weeks) {
		return Math.min(12, Math.max(weeks, 1));
	}

	/** Planned hours may exceed the time available by a small margin, because estimates are rough. */
	private static int maxHours(int weeks, int hoursPerWeek) {
		return (int) Math.ceil(weeks * hoursPerWeek * WORKLOAD_TOLERANCE);
	}

	private static void collectIds(JsonChecks checks, JsonNode array, String path, Set<String> ids, Set<String> covered) {
		for (int i = 0; i < array.size(); i++) {
			String id = array.get(i).asString("");
			if (ids.contains(id)) {
				covered.add(id);
			}
			else {
				checks.add(path + " contains an unknown requirement id: " + id + ".");
			}
		}
	}

	/** Trims the skill texts and drops skills without a name; validation has already checked the shape. */
	private static List<Skill> cleanSkills(List<Skill> skills) {
		if (skills == null) {
			return List.of();
		}
		return skills.stream()
				.map(s -> new Skill(Texts.clean(s.name(), 80), Texts.clean(s.why(), 300),
						s.kind() == null ? SkillKind.CORE : s.kind(), Texts.cleanList(s.subtopics(), 8, 120),
						Texts.clean(s.practice(), 300)))
				.filter(s -> s.name() != null && !s.name().isBlank())
				.limit(6)
				.toList();
	}

	private static Result clean(Result raw) {
		List<Milestone> milestones = raw.milestones().stream()
				.sorted(Comparator.comparing(Milestone::startWeek))
				.map(m -> {
					List<Skill> skills = cleanSkills(m.skills());
					return new Milestone(Texts.clean(m.title(), 150), m.startWeek(), m.endWeek(),
							Texts.cleanList(m.requirementIds(), 25, 10),
							Texts.cleanList(skills.stream().map(Skill::name).toList(), 10, 200),
							Texts.cleanList(m.prerequisites(), 8, 200), Texts.cleanList(m.exercises(), 8, 300),
							Texts.cleanList(m.outcomes(), 8, 300), Texts.clean(m.checkpoint(), 300), m.estimatedHours(),
							Texts.clean(m.summary(), 500), skills);
				})
				.toList();
		List<Project> projects = raw.projects().stream()
				.map(p -> new Project(Texts.clean(p.title(), 150), Texts.clean(p.description(), 800),
						Texts.cleanList(p.closesRequirementIds(), 25, 10), Texts.cleanList(p.deliverables(), 8, 300),
						Texts.clean(p.resumeBullet(), 300)))
				.toList();
		return new Result(Texts.cleanList(raw.objectives(), 6, 300), milestones, projects);
	}

	public record Result(List<String> objectives, List<Milestone> milestones, List<Project> projects) {
	}
}
