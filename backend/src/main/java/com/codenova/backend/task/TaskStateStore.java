package com.codenova.backend.task;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import java.time.Instant;
import java.util.Arrays;
import lombok.RequiredArgsConstructor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

/**
 * Atomic status changes for background resources. Moving a status with a condition on its current value means two
 * workers can never process the same resource at the same time.
 */
@Component
@RequiredArgsConstructor
public class TaskStateStore {

	private final MongoTemplate mongo;

	/** Moves the status to {@code to} only if it is currently one of {@code from}. Returns true when it moved. */
	public boolean transition(TaskField field, String id, TaskStatus to, TaskStatus... from) {
		Query query = Query.query(Criteria.where("_id").is(id)
				.and(field.statusField()).in(Arrays.stream(from).map(Enum::name).toList()));
		Update update = new Update().set(field.statusField(), to.name()).set("updatedAt", Instant.now());
		if (to != TaskStatus.FAILED) {
			update.unset(field.errorField());
		}
		return mongo.updateFirst(query, update, field.type()).getModifiedCount() == 1;
	}

	/** Records a failure with its user-facing reason. */
	public void fail(TaskField field, String id, TaskError error) {
		mongo.updateFirst(Query.query(Criteria.where("_id").is(id)),
				new Update().set(field.statusField(), TaskStatus.FAILED.name())
						.set(field.errorField(), error)
						.set("updatedAt", Instant.now()),
				field.type());
	}

	/** Marks work that was PROCESSING before {@code before} as FAILED, so the user can retry it. */
	public long failInterrupted(TaskField field, Instant before, TaskError error) {
		Query query = Query.query(Criteria.where(field.statusField()).is(TaskStatus.PROCESSING.name())
				.orOperator(Criteria.where("updatedAt").lt(before), Criteria.where("updatedAt").exists(false)));
		Update update = new Update().set(field.statusField(), TaskStatus.FAILED.name()).set(field.errorField(), error);
		return mongo.updateMulti(query, update, field.type()).getModifiedCount();
	}

	/** Where a resource keeps its task status. */
	public record TaskField(Class<?> type, String statusField, String errorField) {

		public static TaskField of(Class<?> type) {
			return new TaskField(type, "status", "error");
		}
	}
}
