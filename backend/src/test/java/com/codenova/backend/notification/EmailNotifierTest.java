package com.codenova.backend.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.codenova.backend.application.Application;
import com.codenova.backend.auth.User;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.config.AppProperties;
import com.codenova.backend.job.Job;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskType;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.data.mongodb.core.MongoTemplate;

class EmailNotifierTest {

	MongoTemplate mongo = mock(MongoTemplate.class);
	TaskPublisher publisher = mock(TaskPublisher.class);
	TaskStateStore states = mock(TaskStateStore.class);
	Application application = new Application();
	Job job = new Job();

	@BeforeEach
	void setUp() {
		application.setId("A1");
		application.setApplicantId("U-app");
		application.setRecruiterId("U-rec");
		application.setStatus(Application.Status.SHORTLISTED);
		job.setId("J1");
		job.setTitle("Backend Engineer\r\nBcc: someone@example.com");
		job.setCompanyName("Acme");
		when(mongo.findById("U-app", User.class)).thenReturn(user("Nimal", "nimal@example.com"));
		when(mongo.findById("U-rec", User.class)).thenReturn(user("Rita", "rita@example.com"));
		AtomicInteger ids = new AtomicInteger();
		when(mongo.insert(any(EmailMessage.class))).thenAnswer(inv -> {
			EmailMessage email = inv.getArgument(0);
			email.setId("E" + ids.incrementAndGet());
			return email;
		});
	}

	@Test
	void applyQueuesOneEmailForTheApplicantAndOneForTheRecruiter() {
		when(publisher.tryPublish(eq(TaskType.EMAIL), anyString())).thenReturn(true);

		notifier(true).applicationSubmitted(application, job);

		List<EmailMessage> emails = inserted(2);
		assertThat(emails).extracting(EmailMessage::getTo).containsExactly("nimal@example.com", "rita@example.com");
		assertThat(emails).extracting(EmailMessage::getReason)
				.containsExactly("APPLICATION_SUBMITTED", "APPLICATION_RECEIVED");
		assertThat(emails).allSatisfy(e -> {
			assertThat(e.getStatus()).isEqualTo(TaskStatus.PENDING);
			assertThat(e.getApplicationId()).isEqualTo("A1");
			// A line break in the job title must not reach the subject, where it could add a header.
			assertThat(e.getSubject()).doesNotContain("\r", "\n");
		});
		assertThat(emails.get(1).getBody()).contains("http://localhost:4200/recruiter/jobs/J1/applications");
		verify(publisher, times(2)).tryPublish(eq(TaskType.EMAIL), anyString());
	}

	@Test
	void statusChangeEmailsTheApplicantWithTheNewStatus() {
		when(publisher.tryPublish(eq(TaskType.EMAIL), anyString())).thenReturn(true);

		notifier(true).statusChanged(application, job);

		EmailMessage email = inserted(1).getFirst();
		assertThat(email.getTo()).isEqualTo("nimal@example.com");
		assertThat(email.getReason()).isEqualTo("STATUS_SHORTLISTED");
		assertThat(email.getBody()).contains("is now: shortlisted.");
	}

	@Test
	void disabledMailSendsNothing() {
		notifier(false).applicationSubmitted(application, job);

		verify(mongo, never()).insert(any(EmailMessage.class));
		verify(publisher, never()).tryPublish(any(), anyString());
	}

	@Test
	void emailIsMarkedFailedWhenTheQueueIsDown() {
		when(publisher.tryPublish(eq(TaskType.EMAIL), anyString())).thenReturn(false);

		notifier(true).statusChanged(application, job);

		verify(states).fail(EmailSender.FIELD, "E1", TaskPublisher.QUEUE_UNAVAILABLE);
	}

	@Test
	void databaseErrorNeverReachesTheApplicationFlow() {
		when(mongo.findById("U-app", User.class)).thenThrow(new DataAccessResourceFailureException("down"));

		assertThatCode(() -> notifier(true).applicationSubmitted(application, job)).doesNotThrowAnyException();
		assertThatCode(() -> notifier(true).statusChanged(application, job)).doesNotThrowAnyException();
	}

	private EmailNotifier notifier(boolean enabled) {
		AppProperties properties = new AppProperties(null, null, null,
				new AppProperties.Mail(enabled, "no-reply@codenova.local", "http://localhost:4200/"));
		return new EmailNotifier(mongo, publisher, states, properties);
	}

	private List<EmailMessage> inserted(int count) {
		ArgumentCaptor<EmailMessage> captor = ArgumentCaptor.forClass(EmailMessage.class);
		verify(mongo, times(count)).insert(captor.capture());
		return captor.getAllValues();
	}

	private static User user(String name, String email) {
		User user = new User();
		user.setName(name);
		user.setEmail(email);
		return user;
	}
}
