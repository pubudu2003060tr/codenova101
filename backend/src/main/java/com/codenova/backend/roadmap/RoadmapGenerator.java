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

	private static final String SYSTEM = """
			You create a personalised, time-bound learning roadmap for a job applicant from their gap analysis.
			- Cover REQUIRED gaps before PREFERRED ones. Do not teach what the applicant already has; build on their strengths.
			- milestones: consecutive periods inside the timeframe, in weeks. Each has a title, startWeek, endWeek, the \
			requirementIds it addresses, topics, prerequisites, practical exercises, expected outcomes and a checkpoint \
			that shows the milestone is done.
			- Fit the workload to the hours per week.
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
				+ "\nHours per week: " + (hoursPerWeek == null ? "not specified, assume about 8" : hoursPerWeek)
				+ "\nAlready demonstrated: " + (strengths.isEmpty() ? "nothing specific" : String.join(", ", strengths))
				+ "\n\nGaps (id | importance | status | requirement):\n" + gapLines;

		Map<String, Object> schema = object(
				"objectives", array(string()),
				"milestones", array(object("title", string(), "startWeek", integer(), "endWeek", integer(),
						"requirementIds", array(enumOf(ids.toArray(String[]::new))), "topics", array(string()),
						"prerequisites", array(string()), "exercises", array(string()), "outcomes", array(string()),
						"checkpoint", string())),
				"projects", array(object("title", string(), "description", string(),
						"closesRequirementIds", array(enumOf(ids.toArray(String[]::new))),
						"deliverables", array(string()), "resumeBullet", string())));

		LlmRequest request = new LlmRequest("roadmap", SYSTEM, user, schema,
				json -> validate(json, weeks, new HashSet<>(ids), requiredGapIds, !gaps.isEmpty()));
		Result raw = llm.call(request, Result.class);
		return clean(raw);
	}

	private static List<String> validate(JsonNode json, int weeks, Set<String> ids, Set<String> requiredGapIds,
			boolean hasGaps) {
		JsonChecks checks = new JsonChecks();
		checks.stringArray(json, "objectives", "objectives", 1, 8, 400);
		Set<String> covered = new HashSet<>();
		JsonNode milestones = checks.array(json, "milestones", "milestones", 1, Math.min(12, Math.max(weeks, 1)));
		for (int i = 0; i < milestones.size(); i++) {
			JsonNode m = milestones.get(i);
			String path = "milestones[" + i + "]";
			checks.text(m, "title", path + ".title", 200, false);
			checks.integer(m, "startWeek", path + ".startWeek", 1, weeks);
			checks.integer(m, "endWeek", path + ".endWeek", 1, weeks);
			if (m.path("startWeek").asInt() > m.path("endWeek").asInt()) {
				checks.add(path + ".startWeek must not be after endWeek.");
			}
			checks.stringArray(m, "topics", path + ".topics", 1, 10, 300);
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
		if (requiredGapIds.size() <= MAX_REQUIRED_GAPS_TO_ENFORCE) {
			for (String id : requiredGapIds) {
				if (!covered.contains(id)) {
					checks.add("Required gap " + id + " is not addressed by any milestone or project.");
				}
			}
		}
		return checks.problems();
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

	private static Result clean(Result raw) {
		List<Milestone> milestones = raw.milestones().stream()
				.sorted(Comparator.comparing(Milestone::startWeek))
				.map(m -> new Milestone(Texts.clean(m.title(), 150), m.startWeek(), m.endWeek(),
						Texts.cleanList(m.requirementIds(), 25, 10), Texts.cleanList(m.topics(), 10, 200),
						Texts.cleanList(m.prerequisites(), 8, 200), Texts.cleanList(m.exercises(), 8, 300),
						Texts.cleanList(m.outcomes(), 8, 300), Texts.clean(m.checkpoint(), 300)))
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
