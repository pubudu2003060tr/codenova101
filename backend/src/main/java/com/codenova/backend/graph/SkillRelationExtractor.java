package com.codenova.backend.graph;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.enumOf;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.ai.Prompts;
import com.codenova.backend.common.Texts;
import com.codenova.backend.job.JobEnums.RequirementCategory;
import com.codenova.backend.job.Requirement;
import com.codenova.backend.job.SkillRelation;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * AI operation: which of a job's skill requirements are related. One call per job version, with skill names only.
 * The model may only use the given requirement ids; code removes self-links and duplicates.
 */
@Component
@RequiredArgsConstructor
public class SkillRelationExtractor {

	static final int MAX_RELATIONS = 30;

	private static final String SYSTEM = """
			You find relations between the skills a job asks for, to draw a skill knowledge graph.
			- Two skills are related when one is part of or builds on the other (Spring Boot and Java), they belong to \
			the same technology family (Docker and Kubernetes), or they are commonly used together for the same task \
			(REST APIs and Spring Boot).
			- Use only the ids in the list. Never link a skill to itself. List each pair once.
			- Prefer fewer, clear relations over many weak ones. Return an empty list when no skills are related.
			- reason: one short sentence, at most 15 words.""";

	private final LlmClient llm;

	/** Returns the relations between the job's SKILL requirements; empty when fewer than two skills exist. */
	public List<SkillRelation> extract(List<Requirement> requirements) {
		List<Requirement> skills = requirements.stream().filter(r -> r.category() == RequirementCategory.SKILL).toList();
		if (skills.size() < 2) {
			return List.of();
		}
		List<String> ids = skills.stream().map(Requirement::id).toList();
		String list = skills.stream().map(r -> r.id() + ": " + r.name()).collect(Collectors.joining("\n"));
		Map<String, Object> schema = object("relations", array(object(
				"from", enumOf(ids.toArray(String[]::new)),
				"to", enumOf(ids.toArray(String[]::new)),
				"reason", string())));
		LlmRequest request = new LlmRequest("skill-relations", SYSTEM,
				"Find the related skills in this list.\n\n" + Prompts.document("skills", list), schema,
				json -> validate(json, ids));
		RawRelations raw = llm.call(request, RawRelations.class);
		return normalise(raw.relations(), Set.copyOf(ids));
	}

	static List<String> validate(JsonNode json, List<String> ids) {
		JsonChecks checks = new JsonChecks();
		JsonNode items = checks.array(json, "relations", "relations", 0, 60);
		for (int i = 0; i < items.size(); i++) {
			JsonNode item = items.get(i);
			checks.oneOf(item, "from", "relations[" + i + "].from", ids);
			checks.oneOf(item, "to", "relations[" + i + "].to", ids);
			checks.text(item, "reason", "relations[" + i + "].reason", 200, true);
		}
		return checks.problems();
	}

	/** Keeps relations between two different known skills, each unordered pair once, up to MAX_RELATIONS. */
	static List<SkillRelation> normalise(List<SkillRelation> raw, Set<String> ids) {
		List<SkillRelation> result = new ArrayList<>();
		Set<String> pairs = new HashSet<>();
		for (SkillRelation r : raw == null ? List.<SkillRelation>of() : raw) {
			if (r == null || !ids.contains(r.from()) || !ids.contains(r.to()) || r.from().equals(r.to())) {
				continue;
			}
			String pair = r.from().compareTo(r.to()) < 0 ? r.from() + "|" + r.to() : r.to() + "|" + r.from();
			if (pairs.add(pair)) {
				result.add(new SkillRelation(r.from(), r.to(), Texts.clean(r.reason(), 150)));
			}
			if (result.size() == MAX_RELATIONS) {
				break;
			}
		}
		return result;
	}

	record RawRelations(List<SkillRelation> relations) {
	}
}
