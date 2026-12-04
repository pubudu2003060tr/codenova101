package com.codenova.backend.task;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.error.ApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/** Queues background work. The message holds only the task type and the resource id, never document content. */
@Slf4j
@Component
@RequiredArgsConstructor
public class TaskPublisher {

	public static final TaskError QUEUE_UNAVAILABLE = new TaskError("QUEUE_UNAVAILABLE",
			"Background processing is temporarily unavailable. Please retry.");

	private final RabbitTemplate rabbitTemplate;

	public void publish(TaskType type, String resourceId) {
		if (!tryPublish(type, resourceId)) {
			throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, QUEUE_UNAVAILABLE.code(), QUEUE_UNAVAILABLE.message());
		}
	}

	/** Returns false instead of throwing, so the caller can mark the resource FAILED and let the user retry. */
	public boolean tryPublish(TaskType type, String resourceId) {
		try {
			rabbitTemplate.convertAndSend(RabbitConfig.AI_TASKS_QUEUE, type.name() + ":" + resourceId);
			return true;
		}
		catch (AmqpException e) {
			log.error("Could not queue task {} for {}: {}", type, resourceId, e.getClass().getSimpleName());
			return false;
		}
	}
}
