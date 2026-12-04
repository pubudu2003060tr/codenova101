package com.codenova.backend.ai;

import com.codenova.backend.ai.LlmException.Code;
import com.codenova.backend.common.config.AppProperties;
import java.net.http.HttpClient;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicReference;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The only way the application talks to the model.
 *
 * Every call has a timeout, a bounded number of attempts with a growing delay, JSON parsing, schema-guided output and
 * business validation. An invalid response triggers a repair request that tells the model what was wrong. When all
 * attempts fail the caller gets an {@link LlmException}; no result is ever invented and no other model is called.
 */
@Slf4j
@Component
public class LlmClient {

	private static final int MAX_REPAIR_ECHO = 4000;

	private final AppProperties.Llm config;
	private final JsonMapper mapper = JsonMapper.builder()
			.disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
			.build();
	private final RestClient http;
	private final Semaphore permits;
	private final boolean faultsAllowed;
	private final AtomicReference<LlmFaultMode> faultMode;

	public LlmClient(AppProperties properties, Environment environment) {
		this.config = properties.llm();
		this.permits = new Semaphore(config.concurrency(), true);
		this.faultsAllowed = !environment.acceptsProfiles(Profiles.of("prod"));
		this.faultMode = new AtomicReference<>(faultsAllowed ? config.faultMode() : LlmFaultMode.NONE);

		JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
				HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
		factory.setReadTimeout(Duration.ofSeconds(config.timeoutSeconds()));
		RestClient.Builder builder = RestClient.builder().baseUrl(config.baseUrl()).requestFactory(factory);
		if (config.apiKey() != null && !config.apiKey().isBlank()) {
			builder.defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + config.apiKey());
		}
		this.http = builder.build();
	}

	public LlmFaultMode getFaultMode() {
		return faultMode.get();
	}

	/** Changes the simulated failure at runtime. Has no effect in the prod profile. */
	public void setFaultMode(LlmFaultMode mode) {
		if (faultsAllowed) {
			faultMode.set(mode);
			log.warn("LLM fault mode set to {}", mode);
		}
	}

	/** Runs the operation and returns a validated JSON object, or throws {@link LlmException}. */
	public JsonNode call(LlmRequest request) {
		try {
			permits.acquire();
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new LlmException(Code.AI_UNAVAILABLE, "interrupted while waiting for a model slot");
		}
		try {
			return callWithRetries(request);
		}
		finally {
			permits.release();
		}
	}

	/** Runs the operation and maps the validated JSON to a Java type. */
	public <T> T call(LlmRequest request, Class<T> type) {
		JsonNode json = call(request);
		try {
			return mapper.treeToValue(json, type);
		}
		catch (JacksonException e) {
			log.warn("LLM {} passed validation but could not be mapped to {}", request.operation(), type.getSimpleName());
			throw new LlmException(Code.AI_INVALID_RESPONSE, "response could not be mapped");
		}
	}

	private JsonNode callWithRetries(LlmRequest request) {
		List<Map<String, String>> baseMessages = List.of(
				message("system", request.system() + Prompts.UNTRUSTED_DATA_RULES),
				message("user", request.user()));
		List<Map<String, String>> messages = baseMessages;
		LlmException last = null;
		int attempts = request.maxAttempts() > 0 ? Math.min(request.maxAttempts(), config.maxAttempts())
				: config.maxAttempts();

		for (int attempt = 1; attempt <= attempts; attempt++) {
			long started = System.nanoTime();
			String content = null;
			try {
				content = fetchContent(messages, request.schema(), attempt);
				JsonNode json = parse(content);
				List<String> problems = request.validator().apply(json);
				if (problems.isEmpty()) {
					log.info("LLM {} succeeded: attempt={} durationMs={}", request.operation(), attempt, elapsedMs(started));
					return json;
				}
				last = new LlmException(Code.AI_INVALID_RESPONSE, problems.size() + " validation problem(s)");
				messages = repairMessages(baseMessages, content, problems);
			}
			catch (LlmException e) {
				last = e;
				// A response that is not JSON gets a repair request; a transport failure is simply retried.
				messages = e.getCode() == Code.AI_INVALID_RESPONSE && content != null
						? repairMessages(baseMessages, content, List.of("The response was not a single valid JSON object."))
						: baseMessages;
			}
			log.warn("LLM {} failed: attempt={}/{} durationMs={} error={} reason={}", request.operation(), attempt,
					attempts, elapsedMs(started), last.getCode(), last.getMessage());
			if (attempt < attempts) {
				sleep(2000L * attempt);
			}
		}
		throw last;
	}

	private String fetchContent(List<Map<String, String>> messages, Map<String, Object> schema, int attempt) {
		switch (faultMode.get()) {
			case MALFORMED_JSON -> {
				return "Sure! Here is the result: {\"unfinished\": [1, 2";
			}
			case TIMEOUT -> throw new LlmException(Code.AI_TIMEOUT, "simulated timeout");
			case UNAVAILABLE -> throw new LlmException(Code.AI_UNAVAILABLE, "simulated outage");
			case FLAKY -> {
				if (attempt == 1) {
					return "{\"unexpected\": true";
				}
			}
			default -> {
			}
		}

		Map<String, Object> body = new LinkedHashMap<>();
		body.put("model", config.model());
		body.put("stream", false);
		body.put("think", false);
		body.put("format", schema);
		body.put("options", Map.of("temperature", 0, "num_ctx", config.numCtx()));
		body.put("messages", messages);

		String raw;
		try {
			raw = http.post().uri("/api/chat")
					.contentType(MediaType.APPLICATION_JSON)
					.body(mapper.writeValueAsString(body))
					.retrieve()
					.body(String.class);
		}
		catch (ResourceAccessException e) {
			boolean timeout = hasCause(e, HttpTimeoutException.class) || hasCause(e, java.net.SocketTimeoutException.class);
			throw new LlmException(timeout ? Code.AI_TIMEOUT : Code.AI_UNAVAILABLE, e.getClass().getSimpleName());
		}
		catch (RestClientException e) {
			throw new LlmException(Code.AI_UNAVAILABLE, e.getClass().getSimpleName());
		}

		try {
			JsonNode envelope = mapper.readTree(raw == null ? "" : raw);
			String content = envelope.path("message").path("content").asString("");
			if (content.isBlank()) {
				throw new LlmException(Code.AI_INVALID_RESPONSE, "empty model content");
			}
			return content;
		}
		catch (JacksonException e) {
			throw new LlmException(Code.AI_INVALID_RESPONSE, "endpoint reply was not JSON");
		}
	}

	private JsonNode parse(String content) {
		String text = content.strip();
		// Models sometimes wrap JSON in a Markdown code fence.
		if (text.startsWith("```")) {
			text = text.replaceFirst("^```[a-zA-Z]*\\s*", "").replaceFirst("\\s*```$", "");
		}
		try {
			JsonNode json = mapper.readTree(text);
			if (json == null || !json.isObject()) {
				throw new LlmException(Code.AI_INVALID_RESPONSE, "response is not a JSON object");
			}
			return json;
		}
		catch (JacksonException e) {
			throw new LlmException(Code.AI_INVALID_RESPONSE, "response is not valid JSON");
		}
	}

	private static List<Map<String, String>> repairMessages(List<Map<String, String>> base, String previous,
			List<String> problems) {
		List<Map<String, String>> messages = new ArrayList<>(base);
		messages.add(message("assistant",
				previous.length() > MAX_REPAIR_ECHO ? previous.substring(0, MAX_REPAIR_ECHO) : previous));
		messages.add(message("user", "Your previous reply was rejected for these reasons:\n- "
				+ String.join("\n- ", problems.stream().limit(15).toList())
				+ "\nReply again with one corrected JSON object that follows the schema. No other text."));
		return messages;
	}

	private static Map<String, String> message(String role, String content) {
		return Map.of("role", role, "content", content);
	}

	private static boolean hasCause(Throwable error, Class<? extends Throwable> type) {
		for (Throwable t = error; t != null; t = t.getCause()) {
			if (type.isInstance(t)) {
				return true;
			}
		}
		return false;
	}

	private static long elapsedMs(long startedNanos) {
		return (System.nanoTime() - startedNanos) / 1_000_000;
	}

	private static void sleep(long millis) {
		try {
			Thread.sleep(millis);
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new LlmException(Code.AI_UNAVAILABLE, "interrupted between attempts");
		}
	}
}
