package com.codenova.backend.notification;

import com.codenova.backend.application.Application;
import com.codenova.backend.auth.User;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.config.AppProperties;
import com.codenova.backend.job.Job;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Service;

/**
 * Emails about applications: to the applicant when they apply and when the status changes, and to the recruiter
 * when an application arrives. Email is optional, so these methods never throw: a problem is logged and the
 * application flow carries on.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EmailNotifier {

	private final MongoTemplate mongo;
	private final TaskPublisher publisher;
	private final TaskStateStore states;
	private final AppProperties properties;

	public void applicationSubmitted(Application application, Job job) {
		try {
			submitted(application, job);
		}
		catch (RuntimeException e) {
			log.warn("Could not prepare application emails: error={}", e.getClass().getSimpleName());
		}
	}

	public void statusChanged(Application application, Job job) {
		try {
			changed(application, job);
		}
		catch (RuntimeException e) {
			log.warn("Could not prepare status email: error={}", e.getClass().getSimpleName());
		}
	}

	private void submitted(Application application, Job job) {
		User applicant = mongo.findById(application.getApplicantId(), User.class);
		User recruiter = mongo.findById(application.getRecruiterId(), User.class);
		String title = oneLine(job.getTitle());
		String company = oneLine(job.getCompanyName());
		if (applicant != null) {
			queue(applicant.getEmail(), "Application received: " + title, """
					Hello %s,

					Your application for %s at %s has been submitted. The company will review it, and you will get \
					an email when its status changes.

					You can follow it under My Applications: %s/applicant/applications

					CodeNova""".formatted(oneLine(applicant.getName()), title, company, appUrl()),
					"APPLICATION_SUBMITTED", application.getId());
		}
		if (recruiter != null) {
			queue(recruiter.getEmail(), "New application: " + title, """
					Hello %s,

					%s applied for %s. The CV is being evaluated against the job requirements now.

					Review the application: %s/recruiter/jobs/%s/applications

					CodeNova""".formatted(oneLine(recruiter.getName()),
					applicant == null ? "A candidate" : oneLine(applicant.getName()), title, appUrl(), job.getId()),
					"APPLICATION_RECEIVED", application.getId());
		}
	}

	private void changed(Application application, Job job) {
		User applicant = mongo.findById(application.getApplicantId(), User.class);
		if (applicant == null || job == null) {
			return;
		}
		String title = oneLine(job.getTitle());
		String status = application.getStatus().name().toLowerCase(Locale.ROOT).replace('_', ' ');
		queue(applicant.getEmail(), "Application update: " + title, """
				Hello %s,

				The status of your application for %s at %s is now: %s.

				See your applications: %s/applicant/applications

				CodeNova""".formatted(oneLine(applicant.getName()), title, oneLine(job.getCompanyName()), status,
				appUrl()), "STATUS_" + application.getStatus().name(), application.getId());
	}

	private void queue(String to, String subject, String body, String reason, String applicationId) {
		if (!properties.mail().enabled() || to == null || to.isBlank()) {
			return;
		}
		try {
			EmailMessage email = new EmailMessage();
			email.setTo(to);
			email.setSubject(subject);
			email.setBody(body);
			email.setReason(reason);
			email.setApplicationId(applicationId);
			email.setStatus(TaskStatus.PENDING);
			email.setCreatedAt(Instant.now());
			email.setUpdatedAt(email.getCreatedAt());
			email = mongo.insert(email);
			if (!publisher.tryPublish(TaskType.EMAIL, email.getId())) {
				states.fail(EmailSender.FIELD, email.getId(), TaskPublisher.QUEUE_UNAVAILABLE);
			}
		}
		catch (RuntimeException e) {
			log.warn("Could not queue email: reason={} error={}", reason, e.getClass().getSimpleName());
		}
	}

	private String appUrl() {
		String url = properties.mail().appUrl();
		return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
	}

	/** Removes line breaks so names and titles cannot add email headers or break the layout. */
	private static String oneLine(String value) {
		return value == null ? "" : value.replaceAll("[\\r\\n\\t]+", " ").strip();
	}
}
