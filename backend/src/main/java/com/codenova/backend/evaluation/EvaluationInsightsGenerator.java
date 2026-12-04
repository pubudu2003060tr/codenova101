package com.codenova.backend.evaluation;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.common.Texts;
import com.codenova.backend.cv.TimelineFlag;
import com.codenova.backend.matching.Match;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * AI operation: turns the validated matches of one candidate into strengths, points a recruiter should verify and
 * interview questions that target those points.
 * Works from structured results only; the CV text is not sent again.
 */
@Component
@RequiredArgsConstructor
public class EvaluationInsightsGenerator {

	private static final String SYSTEM = """
			You help a recruiter review one candidate for a job. You receive a requirement-by-requirement comparison that \
			has already been decided, and date issues found in the CV. Do not change those decisions. Write:
			- strengths: what the CV demonstrates well for this job, with the evidence.
			- pointsToVerify: what the recruiter should check in an interview or with references. Cover partial matches, \
			unverifiable claims, required items the CV does not demonstrate, and the date issues.
			- interviewQuestions: open questions the recruiter can ask to check those points, most important first. Each \
			question names the specific skill or claim and asks for a concrete example. No questions about personal life.
			Strengths and points to verify are neutral, factual sentences about "the candidate". Questions are addressed \
			to the candidate as "you". Never use gendered pronouns (he, she, his, her). At most 5 items per list. \
			NOT_DEMONSTRATED means the CV does not show it, not that the candidate lacks it. Never mention or infer age, gender, ethnicity, \
			religion, marital status, health, nationality or appearance.""";

	private static final Map<String, Object> SCHEMA = object("strengths", array(string()),
			"pointsToVerify", array(string()), "interviewQuestions", array(string()));

	private final LlmClient llm;

	public Insights generate(String jobTitle, List<Match> matches, List<TimelineFlag> timelineFlags) {
		String comparison = matches.stream()
				.sorted(Comparator.comparing(Match::importance))
				.map(m -> m.status() + " | " + m.importance() + " | " + m.name() + " | "
						+ (m.explanation() == null ? "" : m.explanation()))
				.collect(Collectors.joining("\n"));
		String dates = timelineFlags == null || timelineFlags.isEmpty() ? "none"
				: timelineFlags.stream().map(TimelineFlag::message).collect(Collectors.joining("\n"));
		String user = "Job: " + jobTitle + "\n\nComparison (status | importance | requirement | explanation):\n"
				+ comparison + "\n\nDate issues found by code:\n" + dates;
		LlmRequest request = new LlmRequest("evaluation-insights", SYSTEM, user, SCHEMA,
				EvaluationInsightsGenerator::validate);
		Insights raw = llm.call(request, Insights.class);
		return new Insights(Texts.cleanList(raw.strengths(), 5, 400), Texts.cleanList(raw.pointsToVerify(), 5, 400),
				Texts.cleanList(raw.interviewQuestions(), 5, 300));
	}

	private static List<String> validate(JsonNode json) {
		JsonChecks checks = new JsonChecks();
		checks.stringArray(json, "strengths", "strengths", 0, 10, 600);
		checks.stringArray(json, "pointsToVerify", "pointsToVerify", 0, 10, 600);
		checks.stringArray(json, "interviewQuestions", "interviewQuestions", 0, 10, 500);
		return checks.problems();
	}

	public record Insights(List<String> strengths, List<String> pointsToVerify, List<String> interviewQuestions) {
	}
}
