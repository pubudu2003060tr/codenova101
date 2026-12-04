package com.codenova.backend.job;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.job.JobDtos.JobRequest;
import com.codenova.backend.job.JobDtos.JobResponse;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recruiter/jobs")
@RequiredArgsConstructor
public class RecruiterJobController {

	private final RecruiterJobService jobService;

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public JobResponse create(@AuthenticationPrincipal AuthUser caller, @Valid @RequestBody JobRequest request) {
		return jobService.create(caller, request);
	}

	@GetMapping
	public List<JobResponse> list(@AuthenticationPrincipal AuthUser caller) {
		return jobService.list(caller);
	}

	@GetMapping("/{id}")
	public JobResponse get(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return jobService.get(caller, id);
	}

	@PutMapping("/{id}")
	public JobResponse update(@AuthenticationPrincipal AuthUser caller, @PathVariable String id,
			@Valid @RequestBody JobRequest request) {
		return jobService.update(caller, id, request);
	}

	@PostMapping("/{id}/publish")
	public JobResponse publish(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return jobService.publish(caller, id);
	}

	@PostMapping("/{id}/close")
	public JobResponse close(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return jobService.close(caller, id);
	}

	@PostMapping("/{id}/requirements/retry")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public JobResponse retryRequirements(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return jobService.retryRequirements(caller, id);
	}
}
