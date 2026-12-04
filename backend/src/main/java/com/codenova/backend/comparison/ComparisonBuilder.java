package com.codenova.backend.comparison;

import com.codenova.backend.comparison.Comparison.Candidate;
import com.codenova.backend.comparison.Comparison.Cell;
import com.codenova.backend.comparison.Comparison.Recommendation;
import com.codenova.backend.comparison.Comparison.Row;
import com.codenova.backend.evaluation.Evaluation;
import com.codenova.backend.job.Requirement;
import com.codenova.backend.matching.Match;
import com.codenova.backend.matching.Match.MatchStatus;
import com.codenova.backend.matching.Score;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Builds the requirement-by-candidate matrix and the ranking from validated evaluations. Pure code, no model: the same
 * evaluations always give the same result. Candidates are ranked by coverage, then required items matched, then
 * required items partially matched.
 */
final class ComparisonBuilder {

	private static final Comparator<Candidate> RANKING = Comparator.comparingInt(Candidate::coverage)
			.thenComparingInt(Candidate::requiredMatched).thenComparingInt(Candidate::requiredPartial).reversed();

	private ComparisonBuilder() {
	}

	/** Fills requirements, candidates, matrix and recommendation. Evaluations must use the given requirements. */
	static void build(Comparison comparison, List<Requirement> requirements, List<Evaluation> evaluations) {
		List<Candidate> unranked = evaluations.stream().map(ComparisonBuilder::candidate).sorted(RANKING).toList();
		List<Candidate> ranked = new ArrayList<>();
		for (int i = 0; i < unranked.size(); i++) {
			Candidate c = unranked.get(i);
			boolean sameAsPrevious = i > 0 && RANKING.compare(unranked.get(i - 1), c) == 0;
			int rank = sameAsPrevious ? ranked.get(i - 1).rank() : i + 1;
			ranked.add(new Candidate(c.evaluationId(), c.name(), c.coverage(), rank, c.requiredMatched(),
					c.requiredPartial(), c.requiredTotal()));
		}

		Map<String, Map<String, Match>> matchesByEvaluation = evaluations.stream().collect(Collectors.toMap(
				Evaluation::getId,
				e -> e.getMatches().stream().collect(Collectors.toMap(Match::requirementId, Function.identity(), (a, b) -> a))));
		List<Row> matrix = new ArrayList<>();
		for (Requirement requirement : requirements) {
			List<Cell> cells = new ArrayList<>();
			for (Candidate candidate : ranked) {
				Match match = matchesByEvaluation.get(candidate.evaluationId()).get(requirement.id());
				cells.add(match == null ? new Cell(candidate.evaluationId(), MatchStatus.NOT_DEMONSTRATED, null)
						: new Cell(candidate.evaluationId(), match.status(), match.evidence()));
			}
			matrix.add(new Row(requirement.id(), requirement.name(), requirement.importance(), cells));
		}

		Candidate best = ranked.getFirst();
		boolean tied = ranked.size() > 1 && ranked.get(1).rank() == best.rank();
		comparison.setRequirements(requirements);
		comparison.setCandidates(ranked);
		comparison.setMatrix(matrix);
		comparison.setRecommendation(new Recommendation(best.evaluationId(), best.name(), tied, null));
	}

	private static Candidate candidate(Evaluation e) {
		Score score = e.getScore();
		return new Candidate(e.getId(), e.getCandidateName(), score.coverage(), 0, score.required().matched(),
				score.required().partial(), score.required().total());
	}
}
