package com.codenova.backend.task;

import org.springframework.amqp.core.Queue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitConfig {

	public static final String AI_TASKS_QUEUE = "ai.tasks";

	/** Durable, so queued work survives a broker restart. */
	@Bean
	Queue aiTasksQueue() {
		return new Queue(AI_TASKS_QUEUE, true);
	}
}
