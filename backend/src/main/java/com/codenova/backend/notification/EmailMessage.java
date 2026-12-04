package com.codenova.backend.notification;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import java.time.Instant;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** An email waiting to be sent, or the record of one that was sent or failed. Sent by the queue, never in a request. */
@Data
@Document("emails")
public class EmailMessage {

	@Id
	private String id;
	private String to;
	private String subject;
	private String body;
	/** What caused it, for example APPLICATION_SUBMITTED; useful when checking delivery. */
	private String reason;
	private String applicationId;
	private TaskStatus status;
	private TaskError error;
	private Instant createdAt;
	private Instant sentAt;
	private Instant updatedAt;
}
