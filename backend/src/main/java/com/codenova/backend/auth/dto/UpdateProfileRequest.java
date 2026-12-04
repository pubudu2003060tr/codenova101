package com.codenova.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record UpdateProfileRequest(
		@NotBlank @Size(max = 100) String name,
		@Size(max = 100) String title,
		@Size(max = 30) String phone,
		@Size(max = 5) List<@NotBlank @Size(max = 300)
				@Pattern(regexp = "^https?://\\S+$", message = "must start with http:// or https://") String> links) {
}
