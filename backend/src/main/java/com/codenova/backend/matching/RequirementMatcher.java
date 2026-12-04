package com.codenova.backend.matching;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.enumOf;
import static com.codenova.backend.ai.Schemas.nullable;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.ai.Prompts;
import com.codenova.backend.common.Texts;
import com.codenova.backend.job.Requirement;
import com.codenova.backend.matching.Match.MatchStatus;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * AI operation: decides for each requirement what the CV demonstrates, with a quote as evidence. Code then checks
 * every quote against the CV text. Shared by applicant analyses and recruiter evaluations.
 *
 * The CV text is sent here (not only the structured profile) because the model must quote the CV's own words for
 * code to verify them. The result is stored and reused for the same CV and job version.
 */
@Component
@RequiredArgsConstructor
public class RequirementMatcher {

	private static final List<String> STATUSES = Arrays.stream(MatchStatus.values()).map(Enum::name).toList();

	private static final String SYSTEM = """
			You compare a CV with a list of job requirements for a recruitment platform. For every requirement decide \
			what the CV demonstrates.
			Statuses:
			- MATCHED: the CV clearly demonstrates the requirement.
			- PARTIALLY_MATCHED: the CV shows related or weaker evidence, for example fewer years, a closely related \
			technology, or only academic or personal use.
			- NOT_DEMONSTRATED: the CV gives no evidence for it. This means the CV does not show it, not that the person \
			lacks it.
			- UNVERIFIABLE: the CV only names it without any supporting detail, or it cannot be judged from a CV.
			For MATCHED and PARTIALLY_MATCHED, evidence is an exact quote copied from the CV, at most 30 words. \
			Otherwise evidence is null.
			explanation: one or two neutral sentences explaining the decision.
			Return every requirement exactly once, using its id.""";

	private final LlmClient llm;

	public List<Match> match(List<Requirement> requirements, String cvText) {
		List<String> ids = requirements.stream().map(Requirement::id).toList();
		Map<String, Object> schema = object("matches", array(object(
				"requirementId", enumOf(ids.toArray(String[]::new)),
				"status", enumOf(STATUSES.toArray(String[]::new)),
				"evidence", nullable("string"),
				"explanation", string())));
		String list = requirements.stream()
				.map(r -> r.id() + " | " + r.category() + " | " + r.importance() + " | " + r.name())
				.collect(Collectors.joining("\n"));
		LlmRequest request = new LlmRequest("requirement-matching", SYSTEM,
				"Requirements (id | category | importance | name):\n" + list + "\n\n" + Prompts.document("cv", cvText),
				schema, json -> validate(json, ids));
		RawMatches raw = llm.call(request, RawMatches.class);
		return verify(requirements, raw.matches(), Evidence.of(cvText));
	}

	private static List<String> validate(JsonNode json, List<String> ids) {
		JsonChecks checks = new JsonChecks();
		JsonNode items = checks.array(json, "matches", "matches", ids.size(), ids.size());
		Map<String, Integer> counts = new HashMap<>();
		for (int i = 0; i < items.size(); i++) {
			JsonNode item = items.get(i);
			checks.oneOf(item, "requirementId", "matches[" + i + "].requirementId", ids);
			checks.oneOf(item, "status", "matches[" + i + "].status", STATUSES);
			checks.text(item, "explanation", "matches[" + i + "].explanation", 1000, false);
			counts.merge(item.path("requirementId").asString(""), 1, Integer::sum);
		}
		for (String id : ids) {
			int count = counts.getOrDefault(id, 0);
			if (count != 1) {
				checks.add("Requirement " + id + " must appear exactly once but appears " + count + " times.");
			}
		}
		return checks.problems();
	}

	/**
	 * Builds the matches in requirement order. A MATCHED or PARTIALLY_MATCHED decision whose quote cannot be found in
	 * the CV becomes UNVERIFIABLE, so a requirement is never counted on invented evidence.
	 */
	static List<Match> verify(List<Requirement> requirements, List<RawMatch> raw, Evidence cv) {
		Map<String, RawMatch> byId = new HashMap<>();
		raw.forEach(m -> byId.putIfAbsent(m.requirementId(), m));
		List<Match> result = new ArrayList<>();
		for (Requirement r : requirements) {
			RawMatch m = byId.get(r.id());
			MatchStatus status = m.status();
			String evidence = Texts.clean(m.evidence(), 400);
			boolean verified = evidence != null && cv.supports(evidence);
			String explanation = Texts.clean(m.explanation(), 600);
			boolean positive = status == MatchStatus.MATCHED || status == MatchStatus.PARTIALLY_MATCHED;
			if (positive && !verified) {
				status = MatchStatus.UNVERIFIABLE;
				explanation = (explanation == null ? "" : explanation + " ")
						+ "The supporting quote could not be found in the CV, so this could not be confirmed.";
			}
			else if (!positive && !verified) {
				evidence = null;
			}
			result.add(new Match(r.id(), r.name(), r.category(), r.importance(), r.domain(), status, evidence, verified,
					explanation));
		}
		return result;
	}

	record RawMatches(List<RawMatch> matches) {
	}

	record RawMatch(String requirementId, MatchStatus status, String evidence, String explanation) {
	}
}
