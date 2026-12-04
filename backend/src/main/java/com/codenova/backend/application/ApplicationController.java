package com.codenova.backend.application;

import com.codenova.backend.application.ApplicationDtos.ApplicationResponse;
import com.codenova.backend.application.ApplicationDtos.ApplyRequest;
import com.codenova.backend.application.ApplicationDtos.RecruiterApplicationResponse;
import com.codenova.backend.application.ApplicationDtos.StatusRequest;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.PageResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Applicant endpoints under /api/applications, recruiter endpoints under /api/recruiter (role checks in SecurityConfig). */
@RestController
@RequiredArgsConstructor
public class ApplicationController {

	private final ApplicationService applicationService;

	@PostMapping("/api/applications")
	@ResponseStatus(HttpStatus.CREATED)
	public ApplicationResponse apply(@AuthenticationPrincipal AuthUser caller, @Valid @RequestBody ApplyRequest request) {
		return applicationService.apply(caller, request.jobId(), request.cvId());
	}

	@GetMapping("/api/applications")
	public PageResponse<ApplicationResponse> list(@AuthenticationPrincipal AuthUser caller,
			@RequestParam(required = false) String jobId, @RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		return applicationService.listOwn(caller, jobId, Math.max(page, 0), Math.clamp(size, 1, 50));
	}

	@GetMapping("/api/recruiter/jobs/{jobId}/applications")
	public List<RecruiterApplicationResponse> listForJob(@AuthenticationPrincipal AuthUser caller,
			@PathVariable String jobId) {
		return applicationService.listForJob(caller, jobId);
	}

	@PatchMapping("/api/recruiter/applications/{id}/status")
	public RecruiterApplicationResponse changeStatus(@AuthenticationPrincipal AuthUser caller, @PathVariable String id,
			@Valid @RequestBody StatusRequest request) {
		return applicationService.changeStatus(caller, id, request.status());
	}
}
