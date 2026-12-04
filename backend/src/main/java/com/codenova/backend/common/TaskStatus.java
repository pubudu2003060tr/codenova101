package com.codenova.backend.common;

/** State of background work. Allowed moves: PENDING -> PROCESSING -> COMPLETED | FAILED, and FAILED -> PENDING on retry. */
public enum TaskStatus {
	PENDING, PROCESSING, COMPLETED, FAILED
}
