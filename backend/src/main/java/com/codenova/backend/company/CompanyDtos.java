package com.codenova.backend.company;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/** Request and response shapes for the company profile. */
public final class CompanyDtos {

	private static final String HTTP_URL = "^https?://\\S+$";

	private CompanyDtos() {
	}

	public record CompanyRequest(
			@NotBlank @Size(max = 150) String name,
			@Size(max = 500) @Pattern(regexp = HTTP_URL, message = "must start with http:// or https://") String logoUrl,
			@Size(max = 3000) String description,
			@Size(max = 100) String industry,
			@Size(max = 300) @Pattern(regexp = HTTP_URL, message = "must start with http:// or https://") String website,
			@Size(max = 150) String location,
			@Email @Size(max = 200) String contactEmail) {
	}

	public record CompanyResponse(String id, String name, String logoUrl, String description, String industry,
			String website, String location, String contactEmail, Instant createdAt, Instant updatedAt) {

		public static CompanyResponse from(Company c) {
			return new CompanyResponse(c.getId(), c.getName(), c.getLogoUrl(), c.getDescription(), c.getIndustry(),
					c.getWebsite(), c.getLocation(), c.getContactEmail(), c.getCreatedAt(), c.getUpdatedAt());
		}
	}

	/** The short company block shown with a job. */
	public record CompanySummary(String id, String name, String logoUrl, String location) {

		public static CompanySummary from(Company c) {
			return c == null ? null : new CompanySummary(c.getId(), c.getName(), c.getLogoUrl(), c.getLocation());
		}
	}
}
