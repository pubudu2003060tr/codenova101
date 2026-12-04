package com.codenova.backend.company;

import java.time.Instant;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/** A recruiter's company. One recruiter owns exactly one company. */
@Data
@Document("companies")
public class Company {

	@Id
	private String id;
	@Indexed(unique = true)
	private String ownerId;
	private String name;
	/** A link to an image; logos are not uploaded. */
	private String logoUrl;
	private String description;
	private String industry;
	private String website;
	private String location;
	private String contactEmail;
	private Instant createdAt;
	private Instant updatedAt;
}
