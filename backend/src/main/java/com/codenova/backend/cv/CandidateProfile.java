package com.codenova.backend.cv;

import java.util.List;

/** Structured information extracted from a CV and checked against its text. */
public record CandidateProfile(
		String name,
		String headline,
		Double totalExperienceYears,
		List<Skill> skills,
		List<Experience> experience,
		List<Education> education,
		List<String> certifications,
		List<Project> projects,
		List<String> domains) {

	/** @param evidence an exact quote from the CV, or null when no verified quote exists */
	public record Skill(String name, String domain, String evidence) {
	}

	/** @param startDate YYYY-MM or YYYY */
	public record Experience(String title, String company, String startDate, String endDate, Boolean current,
			String summary) {
	}

	public record Education(String qualification, String institution, Integer year) {
	}

	public record Project(String name, String summary, List<String> skills) {
	}
}
