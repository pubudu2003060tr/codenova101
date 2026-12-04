package com.codenova.backend.notification;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.config.AppProperties;
import com.codenova.backend.task.TaskHandler;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskStateStore.TaskField;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

/**
 * Sends queued emails. A failure is recorded on the email and logged without the address or content; it never
 * affects the application that caused the email.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class EmailSender implements TaskHandler {

	public static final TaskField FIELD = TaskField.of(EmailMessage.class);

	private final MongoTemplate mongo;
	private final TaskStateStore states;
	private final JavaMailSender mailSender;
	private final AppProperties properties;

	@Override
	public TaskType type() {
		return TaskType.EMAIL;
	}

	@Override
	public void handle(String emailId) {
		if (!states.transition(FIELD, emailId, TaskStatus.PROCESSING, TaskStatus.PENDING)) {
			return;
		}
		EmailMessage email = mongo.findById(emailId, EmailMessage.class);
		if (email == null) {
			return;
		}
		try {
			SimpleMailMessage message = new SimpleMailMessage();
			message.setFrom(properties.mail().from());
			message.setTo(email.getTo());
			message.setSubject(email.getSubject());
			message.setText(email.getBody());
			mailSender.send(message);
			mongo.updateFirst(Query.query(Criteria.where("_id").is(emailId)), new Update()
					.set("status", TaskStatus.COMPLETED.name()).set("sentAt", Instant.now()).set("updatedAt", Instant.now()),
					EmailMessage.class);
			log.info("Email {} sent: reason={}", emailId, email.getReason());
		}
		catch (MailException | IllegalArgumentException e) {
			log.warn("Email {} failed: reason={} error={}", emailId, email.getReason(), e.getClass().getSimpleName());
			states.fail(FIELD, emailId, new TaskError("EMAIL_FAILED", "The email could not be sent."));
		}
	}
}
