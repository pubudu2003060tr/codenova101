package com.codenova.backend.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.config.AppProperties;
import com.codenova.backend.task.TaskStateStore;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

class EmailSenderTest {

	MongoTemplate mongo = mock(MongoTemplate.class);
	TaskStateStore states = mock(TaskStateStore.class);
	JavaMailSender mailSender = mock(JavaMailSender.class);
	EmailSender sender = new EmailSender(mongo, states, mailSender, new AppProperties(null, null, null,
			new AppProperties.Mail(true, "no-reply@codenova.local", "http://localhost:4200")));

	@BeforeEach
	void setUp() {
		EmailMessage email = new EmailMessage();
		email.setId("E1");
		email.setTo("nimal@example.com");
		email.setSubject("Application update: Backend Engineer");
		email.setBody("Hello");
		email.setReason("STATUS_SHORTLISTED");
		when(mongo.findById("E1", EmailMessage.class)).thenReturn(email);
	}

	@Test
	void sendsAndMarksTheEmailCompleted() {
		when(states.transition(EmailSender.FIELD, "E1", TaskStatus.PROCESSING, TaskStatus.PENDING)).thenReturn(true);

		sender.handle("E1");

		ArgumentCaptor<SimpleMailMessage> message = ArgumentCaptor.forClass(SimpleMailMessage.class);
		verify(mailSender).send(message.capture());
		assertThat(message.getValue().getTo()).containsExactly("nimal@example.com");
		assertThat(message.getValue().getFrom()).isEqualTo("no-reply@codenova.local");
		ArgumentCaptor<Update> update = ArgumentCaptor.forClass(Update.class);
		verify(mongo).updateFirst(any(Query.class), update.capture(), eq(EmailMessage.class));
		assertThat(update.getValue().getUpdateObject().get("$set", org.bson.Document.class).get("status"))
				.isEqualTo("COMPLETED");
	}

	@Test
	void mailServerFailureMarksTheEmailFailed() {
		when(states.transition(EmailSender.FIELD, "E1", TaskStatus.PROCESSING, TaskStatus.PENDING)).thenReturn(true);
		doThrow(new MailSendException("connection refused")).when(mailSender).send(any(SimpleMailMessage.class));

		sender.handle("E1");

		ArgumentCaptor<TaskError> error = ArgumentCaptor.forClass(TaskError.class);
		verify(states).fail(eq(EmailSender.FIELD), eq("E1"), error.capture());
		assertThat(error.getValue().code()).isEqualTo("EMAIL_FAILED");
	}

	@Test
	void alreadyHandledEmailIsNotSentAgain() {
		when(states.transition(EmailSender.FIELD, "E1", TaskStatus.PROCESSING, TaskStatus.PENDING)).thenReturn(false);

		sender.handle("E1");

		verify(mailSender, never()).send(any(SimpleMailMessage.class));
	}
}
