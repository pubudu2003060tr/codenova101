package com.codenova.backend.ai;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import tools.jackson.databind.JsonNode;

/**
 * One focused model operation.
 *
 * @param operation short name used in logs
 * @param system rules for the model
 * @param user the task and its data; document text must already be wrapped with {@link Prompts#document}
 * @param schema JSON schema the response must follow
 * @param validator business checks on the parsed response; returns problems, empty when valid
 */
public record LlmRequest(String operation, String system, String user, Map<String, Object> schema,
		Function<JsonNode, List<String>> validator) {
}
