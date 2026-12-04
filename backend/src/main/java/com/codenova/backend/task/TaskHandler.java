package com.codenova.backend.task;

/**
 * Processes one kind of background task.
 *
 * Implementations must be idempotent (skip work that is already COMPLETED), must record COMPLETED or FAILED on the
 * resource themselves, and should not throw.
 */
public interface TaskHandler {

	TaskType type();

	void handle(String resourceId);
}
