package com.codenova.backend.auth;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@Document("users")
public class User {

	@Id
	private String id;
	private String name;
	/** Stored in lower case. */
	@Indexed(unique = true)
	private String email;
	private String passwordHash;
	private Role role;
	private String title;
	private String phone;
	private List<String> links = new ArrayList<>();
	private Instant createdAt;
}
