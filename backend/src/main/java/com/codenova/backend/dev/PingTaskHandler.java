package com.codenova.backend.dev;

import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmException;
import com.codenova.backend.ai.LlmRequest;
import com.codenova.backend.ai.Schemas;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.realtime.RealtimeNotifier;
import com.codenova.backend.realtime.StatusEvent;
import com.codenova.backend.task.TaskHandler;
import com.codenova.backend.task.TaskType;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/** Proves the path queue -> worker -> model -> validation -> status event. The resource id is the caller's user id. */
@Component
@Profile("dev")
@RequiredArgsConstructor
public class PingTaskHandler implements TaskHandler {

	private final LlmClient llmClient;
	private final RealtimeNotifier notifier;
	private final Map<String, Map<String, Object>> lastResults = new ConcurrentHashMap<>();

	@Override
	public TaskType type() {
		return TaskType.PING;
	}

	@Override
	public void handle(String userId) {
		lastResults.put(userId, Map.of("status", TaskStatus.PROCESSING));
		LlmRequest request = new LlmRequest("ping", "You check that a service works.",
				"Set \"ok\" to true and \"message\" to a short greeting.",
				Schemas.object("ok", Schemas.bool(), "message", Schemas.string()),
				json -> json.path("ok").isBoolean() && json.path("message").isString() ? List.of()
						: List.of("\"ok\" must be a boolean and \"message\" a string."));
		try {
			JsonNode json = llmClient.call(request);
			lastResults.put(userId, Map.of("status", TaskStatus.COMPLETED, "message", json.path("message").asString("")));
			notifier.notifyUser(userId, StatusEvent.of("PING", userId, TaskStatus.COMPLETED, null, null));
		}
		catch (LlmException e) {
			lastResults.put(userId, Map.of("status", TaskStatus.FAILED, "error", e.toTaskError()));
			notifier.notifyUser(userId, StatusEvent.of("PING", userId, TaskStatus.FAILED, null, e.toTaskError()));
		}
	}

	public Map<String, Object> lastResult(String userId) {
		return lastResults.getOrDefault(userId, Map.of("status", "NONE"));
	}
}
