package com.codenova.backend.ai;

import com.codenova.backend.common.TaskError;

/** A model call that failed after all attempts. Carries a user-facing reason, never document content. */
public class LlmException extends RuntimeException {

	public enum Code {
		AI_UNAVAILABLE("AI analysis is temporarily unavailable. Please retry."),
		AI_TIMEOUT("The AI service took too long to respond. Please retry."),
		AI_INVALID_RESPONSE("The AI service returned an unusable response. Please retry.");

		private final String userMessage;

		Code(String userMessage) {
			this.userMessage = userMessage;
		}
	}

	private final Code code;

	public LlmException(Code code, String internalReason) {
		super(internalReason);
		this.code = code;
	}

	public Code getCode() {
		return code;
	}

	public TaskError toTaskError() {
		return new TaskError(code.name(), code.userMessage);
	}
}
