package com.codenova.backend.job;

import com.codenova.backend.job.JobEnums.Importance;
import com.codenova.backend.job.JobEnums.RequirementCategory;

/** One checkable job requirement. The id (R1, R2, ...) is assigned by code, not by the model. */
public record Requirement(String id, String name, RequirementCategory category, Importance importance,
		String domain) {
}
