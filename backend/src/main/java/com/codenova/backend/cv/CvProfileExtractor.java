package com.codenova.backend.cv;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.bool;
import static com.codenova.backend.ai.Schemas.nullable;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.ai.Prompts;
import com.codenova.backend.common.Texts;
import com.codenova.backend.cv.CandidateProfile.Education;
import com.codenova.backend.cv.CandidateProfile.Experience;
import com.codenova.backend.cv.CandidateProfile.Project;
import com.codenova.backend.cv.CandidateProfile.Skill;
import com.codenova.backend.matching.Evidence;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/** AI operation: CV text to a structured candidate profile, then checked against the CV text by code. */
@Component
@RequiredArgsConstructor
public class CvProfileExtractor {

	private static final String SYSTEM = """
			You extract a structured candidate profile from a CV for a recruitment platform.
			- Include only information the CV states. Use null or an empty list when the CV does not say.
			- skills: technical and professional skills. For each, give its competency domain (for example Backend Development, \
			Frontend Development, DevOps, Cloud, Data, Mobile, Testing, Security, Project Management, Soft Skills) and evidence: \
			a short exact quote copied from the CV that shows the skill, or null.
			- experience: one item per role, newest first. Dates as YYYY-MM, or YYYY when the month is not given. \
			current is true when the role has no end date or says present. summary: one sentence.
			- totalExperienceYears: total professional experience in years based on the roles, or null.
			- domains: the candidate's main competency domains.
			- Do not include contact details, age, gender, nationality, religion, marital status or photos.""";

	private static final Map<String, Object> SCHEMA = object(
			"name", nullable("string"),
			"headline", nullable("string"),
			"totalExperienceYears", nullable("number"),
			"skills", array(object("name", string(), "domain", string(), "evidence", nullable("string"))),
			"experience", array(object("title", string(), "company", nullable("string"),
					"startDate", nullable("string"), "endDate", nullable("string"), "current", bool(),
					"summary", nullable("string"))),
			"education", array(object("qualification", string(), "institution", nullable("string"),
					"year", nullable("integer"))),
			"certifications", array(string()),
			"projects", array(object("name", string(), "summary", nullable("string"), "skills", array(string()))),
			"domains", array(string()));

	private final LlmClient llm;

	public CandidateProfile extract(String cvText) {
		LlmRequest request = new LlmRequest("cv-profile", SYSTEM,
				"Extract the candidate profile from this CV.\n\n" + Prompts.document("cv", cvText), SCHEMA,
				CvProfileExtractor::validate);
		return clean(llm.call(request, CandidateProfile.class), Evidence.of(cvText));
	}

	private static List<String> validate(JsonNode json) {
		JsonChecks checks = new JsonChecks();
		JsonNode skills = checks.array(json, "skills", "skills", 0, 120);
		for (int i = 0; i < skills.size(); i++) {
			checks.text(skills.get(i), "name", "skills[" + i + "].name", 200, false);
		}
		JsonNode roles = checks.array(json, "experience", "experience", 0, 40);
		for (int i = 0; i < roles.size(); i++) {
			checks.text(roles.get(i), "title", "experience[" + i + "].title", 300, false);
		}
		JsonNode education = checks.array(json, "education", "education", 0, 20);
		for (int i = 0; i < education.size(); i++) {
			checks.text(education.get(i), "qualification", "education[" + i + "].qualification", 300, false);
		}
		JsonNode projects = checks.array(json, "projects", "projects", 0, 30);
		for (int i = 0; i < projects.size(); i++) {
			checks.text(projects.get(i), "name", "projects[" + i + "].name", 300, false);
		}
		checks.array(json, "certifications", "certifications", 0, 40);
		checks.array(json, "domains", "domains", 0, 20);
		return checks.problems();
	}

	/**
	 * Keeps only what the CV supports: a skill stays when its name appears in the CV or its evidence quote is found
	 * there; an evidence quote that is not in the CV is removed. Also trims and limits every field.
	 */
	static CandidateProfile clean(CandidateProfile raw, Evidence cv) {
		List<Skill> skills = new ArrayList<>();
		Set<String> seen = new HashSet<>();
		for (Skill skill : nonNull(raw.skills())) {
			String name = Texts.clean(skill.name(), 80);
			if (name == null || !seen.add(Texts.normalise(name))) {
				continue;
			}
			String evidence = Texts.clean(skill.evidence(), 300);
			boolean quoteFound = evidence != null && cv.supports(evidence);
			if (!quoteFound && !cv.mentions(name)) {
				continue;
			}
			String domain = Texts.clean(skill.domain(), 60);
			skills.add(new Skill(name, domain == null ? "General" : domain, quoteFound ? evidence : null));
			if (skills.size() == 60) {
				break;
			}
		}

		List<Experience> experience = nonNull(raw.experience()).stream().limit(20)
				.map(e -> new Experience(Texts.clean(e.title(), 120), Texts.clean(e.company(), 120),
						date(e.startDate()), date(e.endDate()), Boolean.TRUE.equals(e.current()),
						Texts.clean(e.summary(), 500)))
				.filter(e -> e.title() != null)
				.toList();
		List<Education> education = nonNull(raw.education()).stream().limit(10)
				.map(e -> new Education(Texts.clean(e.qualification(), 200), Texts.clean(e.institution(), 200),
						e.year() != null && e.year() >= 1950 && e.year() <= 2100 ? e.year() : null))
				.filter(e -> e.qualification() != null)
				.toList();
		List<Project> projects = nonNull(raw.projects()).stream().limit(15)
				.map(p -> new Project(Texts.clean(p.name(), 150), Texts.clean(p.summary(), 500),
						Texts.cleanList(p.skills(), 15, 60)))
				.filter(p -> p.name() != null)
				.toList();
		Double years = raw.totalExperienceYears();
		return new CandidateProfile(Texts.clean(raw.name(), 100), Texts.clean(raw.headline(), 150),
				years != null && years >= 0 && years <= 60 ? Math.round(years * 10) / 10.0 : null, skills, experience,
				education, Texts.cleanList(raw.certifications(), 20, 150), projects,
				Texts.cleanList(raw.domains(), 10, 60));
	}

	/** Keeps a date only in the expected YYYY-MM or YYYY format. */
	private static String date(String value) {
		return TimelineChecker.parse(value, false) == null ? null : value.strip();
	}

	private static <T> List<T> nonNull(List<T> list) {
		return list == null ? List.of() : list.stream().filter(java.util.Objects::nonNull).toList();
	}
}
