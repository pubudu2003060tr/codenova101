package com.codenova.backend.roadmap;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** The roadmap workload check: each milestone's hours must fit its weeks at the applicant's hours per week. */
class RoadmapGeneratorTest {

	private static final ObjectMapper MAPPER = new ObjectMapper();

	private static JsonNode roadmap(String milestones) {
		return MAPPER.readTree("""
				{
				  "objectives": ["Containerise a Spring Boot service"],
				  "milestones": [%s],
				  "projects": [{"title": "Shipment API", "description": "A small API", "closesRequirementIds": ["R1"],
				                "deliverables": ["Dockerfile"], "resumeBullet": "Built a containerised API"}]
				}""".formatted(milestones));
	}

	private static final String SKILL = """
			{"name": "Dockerfiles", "why": "The job ships services as containers.", "kind": "CORE",
			 "subtopics": ["FROM and layers", "Multi-stage builds", "COPY vs ADD", "Health checks"],
			 "practice": "Containerise an API"}""";

	private static String milestone(int start, int end, Object hours) {
		return milestone(start, end, hours,
				SKILL + "," + SKILL.replace("Dockerfiles", "Compose") + "," + SKILL.replace("Dockerfiles", "Volumes"));
	}

	private static String milestone(int start, int end, Object hours, String skills) {
		return """
				{"title": "Docker", "startWeek": %d, "endWeek": %d, "summary": "Learn containers.", "requirementIds": ["R1"],
				 "skills": [%s], "prerequisites": [], "exercises": [], "outcomes": [], "checkpoint": "Run it",
				 "estimatedHours": %s}"""
				.formatted(start, end, skills, hours);
	}

	private static List<String> validate(JsonNode json, int weeks, int hoursPerWeek) {
		return RoadmapGenerator.validate(json, weeks, hoursPerWeek, Set.of("R1"), Set.of("R1"), true);
	}

	@Test
	void acceptsAWorkloadThatFitsTheWeeks() {
		// Weeks 1-2 and 3-4 at 8 hours a week: up to 20 hours each with the margin.
		JsonNode json = roadmap(milestone(1, 2, 16) + "," + milestone(3, 4, 18));
		assertThat(validate(json, 4, 8)).isEmpty();
	}

	@Test
	void rejectsAMilestoneThatNeedsMoreHoursThanItsWeeksAllow() {
		JsonNode json = roadmap(milestone(1, 1, 40));
		assertThat(validate(json, 4, 8))
				.anySatisfy(p -> assertThat(p).contains("milestones[0].estimatedHours is 40").contains("at most 10"));
	}

	@Test
	void requiresDetailedSkillsInEachMilestone() {
		String vague = SKILL.replace("\"FROM and layers\", \"Multi-stage builds\", \"COPY vs ADD\", \"Health checks\"",
				"\"Basics\"").replace("CORE", "MAYBE");
		JsonNode json = roadmap(milestone(1, 2, 16, vague));
		assertThat(validate(json, 4, 8))
				.anySatisfy(p -> assertThat(p).contains("milestones[0].skills must have at least 3"))
				.anySatisfy(p -> assertThat(p).contains("milestones[0].skills[0].subtopics must have at least 4"))
				.anySatisfy(p -> assertThat(p).contains("milestones[0].skills[0].kind must be one of"));
	}

	@Test
	void requiresAboutOneMilestoneEveryThreeWeeks() {
		// 12 weeks need at least 4 milestones; two long stages are too vague.
		JsonNode json = roadmap(milestone(1, 6, 60) + "," + milestone(7, 12, 60));
		assertThat(validate(json, 12, 10)).anySatisfy(p -> assertThat(p).contains("milestones must have at least 4"));
		assertThat(RoadmapGenerator.minMilestones(1)).isEqualTo(1);
		assertThat(RoadmapGenerator.minMilestones(4)).isEqualTo(2);
		assertThat(RoadmapGenerator.minMilestones(52)).isEqualTo(8);
		assertThat(RoadmapGenerator.maxMilestones(2)).isEqualTo(2);
	}

	@Test
	void rejectsAMissingEstimate() {
		JsonNode json = roadmap(milestone(1, 2, "null"));
		assertThat(validate(json, 4, 8)).anySatisfy(p -> assertThat(p).contains("milestones[0].estimatedHours must be"));
	}

	@Test
	void rejectsOverlappingMilestonesThatOverloadTheWholeRoadmap() {
		// Each milestone fits its own weeks, but together they need 60 hours in a 3-week roadmap at 10 hours a week.
		JsonNode json = roadmap(milestone(1, 2, 25) + "," + milestone(1, 2, 25) + "," + milestone(1, 1, 10));
		assertThat(validate(json, 3, 10)).anySatisfy(p -> assertThat(p).contains("60 hours in total").contains("at most 38"));
	}
}
