package com.codenova.backend.job;

/** Value sets used by jobs and their requirements. */
public final class JobEnums {

	private JobEnums() {
	}

	/** COMPANY jobs belong to a recruiter's company. CUSTOM jobs are private descriptions pasted by an applicant. */
	public enum JobSource {
		COMPANY, CUSTOM
	}

	public enum JobStatus {
		DRAFT, PUBLISHED, CLOSED
	}

	public enum EmploymentType {
		FULL_TIME, PART_TIME, CONTRACT, INTERNSHIP
	}

	public enum RequirementCategory {
		SKILL, EXPERIENCE, EDUCATION, CERTIFICATION
	}

	public enum Importance {
		REQUIRED, PREFERRED
	}
}
