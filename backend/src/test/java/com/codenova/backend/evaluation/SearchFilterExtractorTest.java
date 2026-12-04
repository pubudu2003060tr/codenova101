package com.codenova.backend.evaluation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.evaluation.SearchFilterExtractor.SearchFilters;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import tools.jackson.databind.ObjectMapper;

@ExtendWith(MockitoExtension.class)
class SearchFilterExtractorTest {

	@Mock
	LlmClient llm;
	@InjectMocks
	SearchFilterExtractor extractor;

	@Test
	void usesFewerAttemptsAndWrapsTheQuestionAsData() {
		when(llm.call(any(LlmRequest.class), eq(SearchFilters.class)))
				.thenReturn(new SearchFilters(List.of("AWS"), List.of(), List.of(), null));

		extractor.extract("who has cloud experience?");

		ArgumentCaptor<LlmRequest> request = ArgumentCaptor.forClass(LlmRequest.class);
		verify(llm).call(request.capture(), eq(SearchFilters.class));
		assertThat(request.getValue().maxAttempts()).isEqualTo(2);
		assertThat(request.getValue().user()).contains("who has cloud experience?");
	}

	@Test
	void cleansTheModelOutput() {
		when(llm.call(any(LlmRequest.class), eq(SearchFilters.class)))
				.thenReturn(new SearchFilters(List.of(" AWS ", "", "AWS"), List.of("Cloud"), List.of("led a team"), -2.0));

		SearchFilters filters = extractor.extract("question");

		assertThat(filters.skills()).containsExactly("AWS");
		assertThat(filters.minExperienceYears()).isNull();
	}

	@Test
	void capsTheMinimumExperience() {
		when(llm.call(any(LlmRequest.class), eq(SearchFilters.class)))
				.thenReturn(new SearchFilters(List.of(), List.of(), List.of(), 300.0));

		assertThat(extractor.extract("question").minExperienceYears()).isEqualTo(50.0);
	}

	@Test
	void validatorRejectsAWrongExperienceType() throws Exception {
		when(llm.call(any(LlmRequest.class), eq(SearchFilters.class)))
				.thenReturn(new SearchFilters(List.of(), List.of(), List.of(), null));
		extractor.extract("question");
		ArgumentCaptor<LlmRequest> request = ArgumentCaptor.forClass(LlmRequest.class);
		verify(llm).call(request.capture(), eq(SearchFilters.class));

		ObjectMapper json = new ObjectMapper();
		assertThat(request.getValue().validator().apply(json.readTree(
				"{\"skills\":[],\"domains\":[],\"keywords\":[],\"minExperienceYears\":\"five\"}"))).isNotEmpty();
		assertThat(request.getValue().validator().apply(json.readTree(
				"{\"skills\":[\"AWS\"],\"domains\":[],\"keywords\":[],\"minExperienceYears\":3}"))).isEmpty();
	}
}
