package com.codenova.backend.job;

import static com.codenova.backend.ai.Schemas.array;
import static com.codenova.backend.ai.Schemas.enumOf;
import static com.codenova.backend.ai.Schemas.object;
import static com.codenova.backend.ai.Schemas.string;

import com.codenova.backend.ai.JsonChecks;
import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.ai.Prompts;
import com.codenova.backend.common.Texts;
import com.codenova.backend.job.JobEnums.Importance;
import com.codenova.backend.job.JobEnums.RequirementCategory;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/** AI operation: job text to a list of structured requirements, normalised and numbered by code. */
@Component
@RequiredArgsConstructor
public class RequirementExtractor {

	static final int MAX_REQUIREMENTS = 25;

	private static final List<String> CATEGORIES = Arrays.stream(RequirementCategory.values()).map(Enum::name).toList();
	private static final List<String> IMPORTANCE = Arrays.stream(Importance.values()).map(Enum::name).toList();

	private static final String SYSTEM = """
			You extract the requirements from a job description for a recruitment platform.
			- Each requirement is one specific, checkable item: one skill, one experience requirement, one education \
			requirement or one certification.
			- category: SKILL, EXPERIENCE, EDUCATION or CERTIFICATION.
			- importance: PREFERRED when the text says preferred, nice to have, a plus, bonus or desirable; otherwise REQUIRED.
			- domain: the competency domain, for example Backend Development, Frontend Development, DevOps, Cloud, Data, \
			Mobile, Testing, Security, Soft Skills, General.
			- name: short and specific, for example "Spring Boot", "3+ years of backend development", "BSc in Computer Science".
			- At most 20 requirements. Merge duplicates. List a responsibility only when it demands a specific skill.
			- Never include requirements about age, gender, nationality, religion, marital status, health or appearance.""";

	private static final Map<String, Object> SCHEMA = object("requirements", array(object(
			"name", string(),
			"category", enumOf(CATEGORIES.toArray(String[]::new)),
			"importance", enumOf(IMPORTANCE.toArray(String[]::new)),
			"domain", string())));

	private final LlmClient llm;

	public List<Requirement> extract(Job job) {
		LlmRequest request = new LlmRequest("job-requirements", SYSTEM,
				"Extract the requirements of this job.\n\n" + Prompts.document("job", jobText(job)), SCHEMA,
				RequirementExtractor::validate);
		RawRequirements raw = llm.call(request, RawRequirements.class);
		return normalise(raw.requirements(), job);
	}

	private static List<String> validate(JsonNode json) {
		JsonChecks checks = new JsonChecks();
		JsonNode items = checks.array(json, "requirements", "requirements", 1, 40);
		for (int i = 0; i < items.size(); i++) {
			JsonNode item = items.get(i);
			checks.text(item, "name", "requirements[" + i + "].name", 200, false);
			checks.oneOf(item, "category", "requirements[" + i + "].category", CATEGORIES);
			checks.oneOf(item, "importance", "requirements[" + i + "].importance", IMPORTANCE);
		}
		return checks.problems();
	}

	/**
	 * Removes duplicates, adds any skill the recruiter listed explicitly but the model missed, limits the count and
	 * numbers the requirements R1, R2, ... in that order.
	 */
	static List<Requirement> normalise(List<RawRequirement> raw, Job job) {
		List<RawRequirement> items = new ArrayList<>();
		Set<String> seen = new HashSet<>();
		for (RawRequirement r : raw == null ? List.<RawRequirement>of() : raw) {
			String name = Texts.clean(r.name(), 120);
			if (name != null && r.category() != null && r.importance() != null && seen.add(Texts.normalise(name))) {
				String domain = Texts.clean(r.domain(), 60);
				items.add(new RawRequirement(name, r.category(), r.importance(), domain == null ? "General" : domain));
			}
		}
		addListedSkills(items, seen, job.getRequiredSkills(), Importance.REQUIRED);
		addListedSkills(items, seen, job.getPreferredSkills(), Importance.PREFERRED);

		// Required items first, so that a long list keeps what matters most.
		items.sort((a, b) -> a.importance().compareTo(b.importance()));
		List<Requirement> result = new ArrayList<>();
		for (RawRequirement r : items.subList(0, Math.min(items.size(), MAX_REQUIREMENTS))) {
			result.add(new Requirement("R" + (result.size() + 1), r.name(), r.category(), r.importance(), r.domain()));
		}
		return result;
	}

	private static void addListedSkills(List<RawRequirement> items, Set<String> seen, List<String> skills,
			Importance importance) {
		for (String skill : Texts.cleanList(skills, 30, 120)) {
			String key = Texts.normalise(skill);
			boolean covered = seen.stream().anyMatch(s -> (" " + s + " ").contains(" " + key + " "));
			if (!covered && seen.add(key)) {
				items.add(new RawRequirement(skill, RequirementCategory.SKILL, importance, "General"));
			}
		}
	}

	static String jobText(Job job) {
		StringBuilder text = new StringBuilder();
		append(text, "Title", job.getTitle());
		append(text, "Description", job.getDescription());
		append(text, "Responsibilities", job.getResponsibilities());
		append(text, "Required skills", join(job.getRequiredSkills()));
		append(text, "Preferred skills", join(job.getPreferredSkills()));
		append(text, "Qualifications", job.getQualifications());
		append(text, "Experience", job.getExperience());
		return text.toString().strip();
	}

	private static void append(StringBuilder text, String label, String value) {
		if (value != null && !value.isBlank()) {
			text.append(label).append(": ").append(value.strip()).append("\n\n");
		}
	}

	private static String join(List<String> values) {
		return values == null || values.isEmpty() ? null : String.join(", ", values);
	}

	record RawRequirements(List<RawRequirement> requirements) {
	}

	record RawRequirement(String name, RequirementCategory category, Importance importance, String domain) {
	}
}
