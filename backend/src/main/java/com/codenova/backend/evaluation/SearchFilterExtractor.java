package com.codenova.backend.evaluation;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.nullable;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.ai.Prompts;
import com.codenova.backend.common.Texts;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * AI operation: turns a recruiter's question into search filters. The model only reads the question; code runs the
 * filters. A user is waiting, so it gets fewer attempts than background work.
 */
@Component
@RequiredArgsConstructor
public class SearchFilterExtractor {

	private static final int ATTEMPTS = 2;

	private static final String SYSTEM = """
			You turn a recruiter's question about job candidates into search filters. Return:
			- skills: technologies, tools or skills the question asks for, with their usual name (for example "AWS", \
			"Spring Boot"). If the question names a group such as "cloud", list the common members it implies.
			- domains: broad areas the question asks about, such as "Cloud" or "Backend Development".
			- keywords: short phrases to find in CV text for things that are not skills, such as "led a team" or \
			"mentored". Add one or two common rewordings.
			- minExperienceYears: a number only if the question states a minimum number of years, otherwise null.
			Use only what the question asks. Never add filters about age, gender, ethnicity, religion, marital status, \
			nationality, health or appearance; leave such parts out.""";

	private static final Map<String, Object> SCHEMA = object("skills", array(string()), "domains", array(string()),
			"keywords", array(string()), "minExperienceYears", nullable("number"));

	private final LlmClient llm;

	public SearchFilters extract(String question) {
		LlmRequest request = new LlmRequest("candidate-search", SYSTEM,
				"Turn this question into filters.\n\n" + Prompts.document("question", question), SCHEMA,
				SearchFilterExtractor::validate, ATTEMPTS);
		SearchFilters raw = llm.call(request, SearchFilters.class);
		Double years = raw.minExperienceYears();
		return new SearchFilters(Texts.cleanList(raw.skills(), 10, 60), Texts.cleanList(raw.domains(), 5, 60),
				Texts.cleanList(raw.keywords(), 6, 60), years == null || years <= 0 ? null : Math.min(years, 50));
	}

	private static List<String> validate(JsonNode json) {
		JsonChecks checks = new JsonChecks();
		checks.stringArray(json, "skills", "skills", 0, 15, 100);
		checks.stringArray(json, "domains", "domains", 0, 10, 100);
		checks.stringArray(json, "keywords", "keywords", 0, 10, 100);
		JsonNode years = json.get("minExperienceYears");
		if (years != null && !years.isNull() && !years.isNumber()) {
			checks.add("minExperienceYears must be a number or null");
		}
		return checks.problems();
	}

	/** Filters the model produced; code decides which candidates match them. */
	public record SearchFilters(List<String> skills, List<String> domains, List<String> keywords,
			Double minExperienceYears) {

		boolean isEmpty() {
			return skills.isEmpty() && domains.isEmpty() && keywords.isEmpty() && minExperienceYears == null;
		}
	}
}
