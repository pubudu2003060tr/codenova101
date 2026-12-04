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

	private static String milestone(int start, int end, Object hours) {
		return """
				{"title": "Docker", "startWeek": %d, "endWeek": %d, "requirementIds": ["R1"], "topics": ["Images"],
				 "prerequisites": [], "exercises": [], "outcomes": [], "checkpoint": "Run it", "estimatedHours": %s}"""
				.formatted(start, end, hours);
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
