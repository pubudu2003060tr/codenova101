package com.codenova.backend.common.error;

import java.util.Map;

public record ErrorResponse(String code, String message, Map<String, Object> details) {

	public static ErrorResponse of(String code, String message) {
		return new ErrorResponse(code, message, Map.of());
	}
}
