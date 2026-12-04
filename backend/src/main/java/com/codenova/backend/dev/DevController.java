package com.codenova.backend.dev;

import com.codenova.backend.ai.LlmClient;
import com.codenova.backend.ai.LlmFaultMode;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Development-only tools for demonstrating AI failure handling. Not available in the prod profile. */
@RestController
@RequestMapping("/api/dev")
@Profile("dev")
@RequiredArgsConstructor
public class DevController {

	private final LlmClient llmClient;
	private final TaskPublisher taskPublisher;
	private final PingTaskHandler pingTaskHandler;

	public record FaultModeRequest(@NotNull LlmFaultMode mode) {
	}

	@GetMapping("/llm-fault-mode")
	public Map<String, Object> getFaultMode() {
		return Map.of("mode", llmClient.getFaultMode());
	}

	@PutMapping("/llm-fault-mode")
	public Map<String, Object> setFaultMode(@Valid @RequestBody FaultModeRequest request) {
		llmClient.setFaultMode(request.mode());
		return Map.of("mode", llmClient.getFaultMode());
	}

	/** Sends a tiny task through the queue and the model. The result arrives as a PING status event. */
	@PostMapping("/ai-ping")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public Map<String, Object> aiPing(@AuthenticationPrincipal AuthUser caller) {
		taskPublisher.publish(TaskType.PING, caller.id());
		return Map.of("status", "PENDING");
	}

	@GetMapping("/ai-ping")
	public Map<String, Object> lastPing(@AuthenticationPrincipal AuthUser caller) {
		return pingTaskHandler.lastResult(caller.id());
	}
}
