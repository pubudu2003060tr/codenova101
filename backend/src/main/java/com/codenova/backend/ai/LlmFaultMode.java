package com.codenova.backend.ai;

/** Simulated model failures for demonstrating recovery. Ignored in the prod profile. */
public enum LlmFaultMode {
	/** Normal operation. */
	NONE,
	/** Every response is not valid JSON. */
	MALFORMED_JSON,
	/** Every call times out. */
	TIMEOUT,
	/** The endpoint cannot be reached. */
	UNAVAILABLE,
	/** The first attempt of each operation is malformed; later attempts reach the real model. */
	FLAKY
}
