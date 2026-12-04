package com.codenova.backend.task;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/**
 * Consumes queued tasks and passes each to its handler. The number of parallel consumers is limited by configuration,
 * which keeps the load on the model under control. A failing task is never re-queued: the handler marks the resource
 * FAILED and the user decides whether to retry.
 */
@Slf4j
@Component
public class TaskListener {

	private final Map<TaskType, TaskHandler> handlers = new EnumMap<>(TaskType.class);

	public TaskListener(List<TaskHandler> handlerBeans) {
		handlerBeans.forEach(h -> handlers.put(h.type(), h));
	}

	@RabbitListener(queues = RabbitConfig.AI_TASKS_QUEUE)
	public void onMessage(String message) {
		int separator = message.indexOf(':');
		if (separator <= 0) {
			log.error("Ignoring malformed task message");
			return;
		}
		String resourceId = message.substring(separator + 1);
		try {
			TaskType type = TaskType.valueOf(message.substring(0, separator));
			TaskHandler handler = handlers.get(type);
			if (handler == null) {
				log.error("No handler for task type {}", type);
				return;
			}
			handler.handle(resourceId);
		}
		catch (Exception e) {
			log.error("Task failed unexpectedly: message={} error={}", message, e.toString());
		}
	}
}
