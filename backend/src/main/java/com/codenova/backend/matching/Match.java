package com.codenova.backend.matching;

import com.codenova.backend.job.JobEnums.Importance;
import com.codenova.backend.job.JobEnums.RequirementCategory;

/**
 * How a CV relates to one job requirement.
 *
 * @param evidence quote from the CV, or null
 * @param evidenceVerified true when code found the quote in the CV text
 */
public record Match(String requirementId, String name, RequirementCategory category, Importance importance,
		String domain, MatchStatus status, String evidence, boolean evidenceVerified, String explanation) {

	public enum MatchStatus {
		MATCHED, PARTIALLY_MATCHED, NOT_DEMONSTRATED, UNVERIFIABLE
	}
}
