package com.codenova.backend.matching;

import com.codenova.backend.job.JobEnums.Importance;
import com.codenova.backend.matching.Match.MatchStatus;
import java.util.List;

/**
 * Requirement coverage, calculated by code from validated matches so the same matches always give the same score.
 * It describes the evidence in the CV, not the person's ability.
 */
public record Score(int coverage, Group required, Group preferred, String explanation) {

	static final int REQUIRED_WEIGHT = 2;
	static final int PREFERRED_WEIGHT = 1;

	public record Group(int matched, int partial, int notDemonstrated, int unverifiable, int total) {
	}

	public static Score of(List<Match> matches) {
		double earned = 0;
		int possible = 0;
		for (Match match : matches) {
			int weight = match.importance() == Importance.REQUIRED ? REQUIRED_WEIGHT : PREFERRED_WEIGHT;
			possible += weight;
			earned += weight * value(match.status());
		}
		int coverage = possible == 0 ? 0 : (int) Math.round(earned / possible * 100);
		Group required = group(matches, Importance.REQUIRED);
		Group preferred = group(matches, Importance.PREFERRED);
		String explanation = "Required requirements weigh " + REQUIRED_WEIGHT + " and preferred ones "
				+ PREFERRED_WEIGHT + ". A match counts fully, a partial match counts half, and requirements that are "
				+ "not demonstrated or cannot be verified count zero. " + required.matched() + " of " + required.total()
				+ " required and " + preferred.matched() + " of " + preferred.total()
				+ " preferred requirements are fully matched. This score reflects evidence in the CV, not ability.";
		return new Score(coverage, required, preferred, explanation);
	}

	static double value(MatchStatus status) {
		return switch (status) {
			case MATCHED -> 1.0;
			case PARTIALLY_MATCHED -> 0.5;
			case NOT_DEMONSTRATED, UNVERIFIABLE -> 0.0;
		};
	}

	private static Group group(List<Match> matches, Importance importance) {
		int matched = 0;
		int partial = 0;
		int missing = 0;
		int unverifiable = 0;
		for (Match match : matches) {
			if (match.importance() != importance) {
				continue;
			}
			switch (match.status()) {
				case MATCHED -> matched++;
				case PARTIALLY_MATCHED -> partial++;
				case NOT_DEMONSTRATED -> missing++;
				case UNVERIFIABLE -> unverifiable++;
			}
		}
		return new Group(matched, partial, missing, unverifiable, matched + partial + missing + unverifiable);
	}
}
