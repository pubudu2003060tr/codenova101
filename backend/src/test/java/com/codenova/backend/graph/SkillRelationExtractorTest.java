package com.codenova.backend.graph;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.graph.SkillRelationExtractor.RawRelations;
import com.codenova.backend.job.JobEnums.Importance;
import com.codenova.backend.job.JobEnums.RequirementCategory;
import com.codenova.backend.job.Requirement;
import com.codenova.backend.job.SkillRelation;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.ObjectMapper;

@ExtendWith(MockitoExtension.class)
class SkillRelationExtractorTest {

	@Mock
	LlmClient llm;
	@InjectMocks
	SkillRelationExtractor extractor;

	private static Requirement req(String id, String name, RequirementCategory category) {
		return new Requirement(id, name, category, Importance.REQUIRED, "Backend Development");
	}

	@Test
	void skipsTheModelWhenFewerThanTwoSkills() {
		List<SkillRelation> result = extractor.extract(List.of(
				req("R1", "Java", RequirementCategory.SKILL),
				req("R2", "BSc in Computer Science", RequirementCategory.EDUCATION)));

		assertThat(result).isEmpty();
		verifyNoInteractions(llm);
	}

	@Test
	void sendsOnlySkillsAsDataAndCleansTheAnswer() {
		when(llm.call(any(LlmRequest.class), eq(RawRelations.class))).thenReturn(new RawRelations(List.of(
				new SkillRelation("R1", "R2", " Spring Boot is a Java framework "),
				new SkillRelation("R2", "R1", "duplicate in the other direction"),
				new SkillRelation("R1", "R1", "self link"),
				new SkillRelation("R1", "R9", "unknown id"))));

		List<SkillRelation> result = extractor.extract(List.of(
				req("R1", "Java", RequirementCategory.SKILL),
				req("R2", "Spring Boot", RequirementCategory.SKILL),
				req("R3", "3+ years of backend development", RequirementCategory.EXPERIENCE)));

		assertThat(result).containsExactly(new SkillRelation("R1", "R2", "Spring Boot is a Java framework"));
		ArgumentCaptor<LlmRequest> request = ArgumentCaptor.forClass(LlmRequest.class);
		verify(llm).call(request.capture(), eq(RawRelations.class));
		assertThat(request.getValue().user()).contains("<document name=\"skills\">", "R1: Java", "R2: Spring Boot")
				.doesNotContain("3+ years");
	}

	@Test
	void validationRejectsUnknownIds() {
		ObjectMapper mapper = new ObjectMapper();
		List<String> ids = List.of("R1", "R2");

		assertThat(SkillRelationExtractor.validate(
				mapper.readTree("{\"relations\":[{\"from\":\"R1\",\"to\":\"R2\",\"reason\":\"ok\"}]}"), ids)).isEmpty();
		assertThat(SkillRelationExtractor.validate(
				mapper.readTree("{\"relations\":[{\"from\":\"R1\",\"to\":\"R7\",\"reason\":\"x\"}]}"), ids)).isNotEmpty();
		assertThat(SkillRelationExtractor.validate(mapper.readTree("{\"relations\":[]}"), ids)).isEmpty();
	}

	@Test
	void normaliseLimitsTheNumberOfRelations() {
		List<SkillRelation> many = new java.util.ArrayList<>();
		for (int i = 1; i <= 40; i++) {
			many.add(new SkillRelation("R0", "R" + i, null));
		}
		Set<String> ids = new java.util.HashSet<>();
		for (int i = 0; i <= 40; i++) {
			ids.add("R" + i);
		}

		assertThat(SkillRelationExtractor.normalise(many, ids)).hasSize(SkillRelationExtractor.MAX_RELATIONS);
	}
}
