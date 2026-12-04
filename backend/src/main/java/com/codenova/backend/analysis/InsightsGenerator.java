package com.codenova.backend.analysis;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.common.Texts;
import com.codenova.backend.cv.CandidateProfile;
import com.codenova.backend.matching.Match;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * AI operation: turns the validated requirement matches into strengths, gaps, recommendations and CV suggestions.
 * It works from structured results only; the CV text is not sent again.
 */
@Component
@RequiredArgsConstructor
public class InsightsGenerator {

	private static final String SYSTEM = """
			You help a job applicant understand how their CV compares with a job. You receive a requirement-by-requirement \
			comparison that has already been decided. Do not change those decisions. Write:
			- strengths: what the CV demonstrates well for this job.
			- improvements: the most important gaps, most important first. Required requirements come before preferred ones.
			- recommendations: specific, practical actions that close the gaps.
			- cvSuggestions: how to present existing experience more clearly for this job. Never suggest adding skills, \
			experience, qualifications or achievements the applicant does not have; suggest highlighting something only \
			"if you have it".
			Each item is one sentence addressed to the applicant as "you". At most 5 items per list. NOT_DEMONSTRATED means \
			the CV does not show it, not that the applicant lacks it.""";

	private static final Map<String, Object> SCHEMA = object(
			"strengths", array(string()), "improvements", array(string()),
			"recommendations", array(string()), "cvSuggestions", array(string()));

	private final LlmClient llm;

	public Insights generate(String jobTitle, CandidateProfile profile, List<Match> matches) {
		String comparison = matches.stream()
				.sorted(Comparator.comparing(Match::importance))
				.map(m -> m.status() + " | " + m.importance() + " | " + m.name() + " | "
						+ (m.explanation() == null ? "" : m.explanation()))
				.collect(Collectors.joining("\n"));
		String headline = profile == null || profile.headline() == null ? "not stated" : profile.headline();
		String user = "Target job: " + jobTitle + "\nApplicant headline: " + headline
				+ "\n\nComparison (status | importance | requirement | explanation):\n" + comparison;
		LlmRequest request = new LlmRequest("analysis-insights", SYSTEM, user, SCHEMA, InsightsGenerator::validate);
		Insights raw = llm.call(request, Insights.class);
		return new Insights(Texts.cleanList(raw.strengths(), 5, 400), Texts.cleanList(raw.improvements(), 5, 400),
				Texts.cleanList(raw.recommendations(), 5, 400), Texts.cleanList(raw.cvSuggestions(), 5, 400));
	}

	private static List<String> validate(JsonNode json) {
		JsonChecks checks = new JsonChecks();
		for (String field : List.of("strengths", "improvements", "recommendations", "cvSuggestions")) {
			checks.stringArray(json, field, field, 0, 10, 600);
		}
		return checks.problems();
	}

	public record Insights(List<String> strengths, List<String> improvements, List<String> recommendations,
			List<String> cvSuggestions) {
	}
}
