package com.codenova.backend.comparison;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.ai.Prompts;
import com.codenova.backend.common.Texts;
import com.codenova.backend.comparison.Comparison.Candidate;
import com.codenova.backend.comparison.Comparison.Cell;
import com.codenova.backend.comparison.Comparison.Row;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * AI operation: explains a comparison that code already built. It receives the matrix, coverage and the recommended
 * candidate; it cannot change the ranking or the recommendation, only explain them.
 */
@Component
@RequiredArgsConstructor
public class ComparisonExplainer {

	private static final String SYSTEM = """
			You help a recruiter compare candidates for one job. You receive a requirement-by-candidate matrix and each \
			candidate's evidence coverage, both decided already, and the candidate with the highest coverage. Do not \
			change any status, score or ranking. Write:
			- summary: two or three sentences on how the candidates compare.
			- similarities, differences, tradeOffs: short factual sentences.
			- pointsToVerify: what the recruiter should check before deciding.
			- recommendationReasoning: why the recommended candidate has the strongest evidence for this job, and what \
			still needs checking. If the result is tied, say so.
			Refer to candidates by name only; the labels C1, C2 and so on are internal and must not appear in your text. \
			Never use gendered pronouns (he, she, his, her); repeat the name or say "the candidate". \
			At most 5 items per list. NOT_DEMONSTRATED means the CV does not show it, not that the person lacks it. The \
			recommendation is advisory; the recruiter decides. Base everything on CV evidence only.""";

	private static final Map<String, Object> SCHEMA = object("summary", string(),
			"similarities", array(string()), "differences", array(string()), "tradeOffs", array(string()),
			"pointsToVerify", array(string()), "recommendationReasoning", string());

	private final LlmClient llm;

	public Explanation explain(String jobTitle, Comparison comparison) {
		Map<String, String> labels = new HashMap<>();
		StringBuilder candidates = new StringBuilder();
		int index = 1;
		for (Candidate c : comparison.getCandidates()) {
			String label = "C" + index++;
			labels.put(c.evaluationId(), label);
			candidates.append(label).append(" | ").append(c.name()).append(" | coverage ").append(c.coverage())
					.append("% | rank ").append(c.rank()).append(" | required matched ").append(c.requiredMatched())
					.append(" of ").append(c.requiredTotal()).append('\n');
		}
		StringBuilder matrix = new StringBuilder();
		for (Row row : comparison.getMatrix()) {
			matrix.append(row.requirementId()).append(" ").append(row.name()).append(" (").append(row.importance())
					.append(")\n");
			for (Cell cell : row.cells()) {
				matrix.append("  ").append(labels.get(cell.evaluationId())).append(": ").append(cell.status());
				if (cell.evidence() != null) {
					matrix.append(" - \"").append(Texts.clean(cell.evidence(), 160)).append('"');
				}
				matrix.append('\n');
			}
		}
		var recommended = comparison.getRecommendation();
		String user = "Job: " + jobTitle + "\n\nCandidates (label | name | coverage | rank | required matched):\n"
				+ candidates + "\nRecommended by coverage: " + labels.get(recommended.evaluationId()) + " ("
				+ recommended.name() + ")" + (recommended.tied() ? ", tied with another candidate" : "")
				+ "\n\nMatrix with evidence quoted from the CVs:\n" + Prompts.document("matrix", matrix.toString());
		LlmRequest request = new LlmRequest("comparison-explanation", SYSTEM, user, SCHEMA, ComparisonExplainer::validate);
		Explanation raw = llm.call(request, Explanation.class);
		return new Explanation(Texts.clean(raw.summary(), 1200), Texts.cleanList(raw.similarities(), 5, 400),
				Texts.cleanList(raw.differences(), 5, 400), Texts.cleanList(raw.tradeOffs(), 5, 400),
				Texts.cleanList(raw.pointsToVerify(), 5, 400), Texts.clean(raw.recommendationReasoning(), 1200));
	}

	private static List<String> validate(JsonNode json) {
		JsonChecks checks = new JsonChecks();
		checks.text(json, "summary", "summary", 2000, false);
		checks.text(json, "recommendationReasoning", "recommendationReasoning", 2000, false);
		for (String field : List.of("similarities", "differences", "tradeOffs", "pointsToVerify")) {
			checks.stringArray(json, field, field, 0, 10, 600);
		}
		return checks.problems();
	}

	public record Explanation(String summary, List<String> similarities, List<String> differences,
			List<String> tradeOffs, List<String> pointsToVerify, String recommendationReasoning) {
	}
}
