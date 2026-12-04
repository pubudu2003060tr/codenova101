package com.codenova.backend.realtime;

import com.codenova.backend.common.TaskError;
import java.time.Instant;

/** Tells a client that a resource changed. Holds no document data; the client reloads the resource through REST. */
public record StatusEvent(String resourceType, String id, String status, String jobId, TaskError error, Instant at) {

	public static StatusEvent of(String resourceType, String id, Enum<?> status, String jobId, TaskError error) {
		return new StatusEvent(resourceType, id, status.name(), jobId, error, Instant.now());
	}
}
