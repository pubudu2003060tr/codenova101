package com.codenova.backend.task;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.function.BooleanSupplier;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * Makes sure a resource another task depends on (a CV profile, a job's requirements) is ready, so tasks can run in any
 * order. A pending or failed prerequisite is processed in place; one that another worker is processing is waited for.
 */
public final class Prerequisites {

	private static final Duration WAIT_LIMIT = Duration.ofMinutes(10);
	private static final long POLL_MILLIS = 2000;

	private Prerequisites() {
	}

	/**
	 * @param what name used in error messages, for example "CV"
	 * @param load reads the current state
	 * @param claim atomically moves PENDING or FAILED to PROCESSING; true when this caller won
	 * @param process does the work after a successful claim and records COMPLETED or FAILED
	 */
	public static <T> T ensure(String what, Supplier<Optional<T>> load, Function<T, TaskStatus> statusOf,
			Function<T, TaskError> errorOf, BooleanSupplier claim, Runnable process) {
		Instant deadline = Instant.now().plus(WAIT_LIMIT);
		boolean processedHere = false;
		while (true) {
			T item = load.get().orElseThrow(() -> new PrerequisiteException(
					new TaskError("NOT_FOUND", "The " + what + " no longer exists.")));
			TaskStatus status = statusOf.apply(item);
			if (status == TaskStatus.COMPLETED) {
				return item;
			}
			if (status == TaskStatus.FAILED && processedHere) {
				TaskError error = errorOf.apply(item);
				throw new PrerequisiteException(error != null ? error
						: new TaskError("PREREQUISITE_FAILED", "The " + what + " could not be processed. Please retry."));
			}
			if (status != TaskStatus.PROCESSING && claim.getAsBoolean()) {
				process.run();
				processedHere = true;
				continue;
			}
			if (Instant.now().isAfter(deadline)) {
				throw new PrerequisiteException(
						new TaskError("AI_TIMEOUT", "Preparing the " + what + " took too long. Please retry."));
			}
			try {
				Thread.sleep(POLL_MILLIS);
			}
			catch (InterruptedException e) {
				Thread.currentThread().interrupt();
				throw new PrerequisiteException(new TaskError("INTERRUPTED", "Processing was interrupted. Please retry."));
			}
		}
	}

	/** A prerequisite could not be made ready. Carries the reason to show to the user. */
	public static class PrerequisiteException extends RuntimeException {

		private final TaskError error;

		public PrerequisiteException(TaskError error) {
			super(error.code());
			this.error = error;
		}

		public TaskError getError() {
			return error;
		}
	}
}
