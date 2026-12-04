package com.codenova.backend.auth.dto;

import com.codenova.backend.auth.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
		@NotBlank @Size(max = 100) String name,
		@NotBlank @Email @Size(max = 200) String email,
		@NotBlank @Size(min = 8, max = 72, message = "must be between 8 and 72 characters") String password,
		@NotNull Role role) {
}
