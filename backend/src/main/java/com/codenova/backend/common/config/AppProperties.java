package com.codenova.backend.common.config;

import com.codenova.backend.ai.LlmFaultMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Application settings. A missing or invalid value stops the application at startup. */
@Validated
@ConfigurationProperties("app")
public record AppProperties(@Valid @NotNull Jwt jwt, @Valid @NotNull Llm llm, @Valid @NotNull Cors cors,
		@Valid @NotNull Mail mail) {

	public record Jwt(
			@NotBlank @Size(min = 32, message = "must be at least 32 characters") String secret,
			@Min(1) long expiryMinutes) {
	}

	public record Llm(
			@NotBlank String baseUrl,
			@NotBlank String model,
			String apiKey,
			@Min(1) int timeoutSeconds,
			@Min(1) @Max(5) int maxAttempts,
			@Min(1) int concurrency,
			@Min(1024) int numCtx,
			@NotNull LlmFaultMode faultMode) {
	}

	public record Cors(@NotEmpty List<String> allowedOrigins) {
	}

	/** @param appUrl the frontend address used in email links */
	public record Mail(boolean enabled, @NotBlank String from, @NotBlank String appUrl) {
	}
}
