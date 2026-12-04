package com.codenova.backend.auth.dto;

import com.codenova.backend.auth.Role;
import com.codenova.backend.auth.User;
import java.util.List;

public record UserResponse(String id, String name, String email, Role role, String title, String phone,
		List<String> links) {

	public static UserResponse from(User user) {
		return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole(), user.getTitle(),
				user.getPhone(), user.getLinks() == null ? List.of() : user.getLinks());
	}
}
