package com.codenova.backend.comparison;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.comparison.ComparisonService.ComparisonResponse;
import com.codenova.backend.comparison.ComparisonService.CreateComparisonRequest;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recruiter")
@RequiredArgsConstructor
public class ComparisonController {

	private final ComparisonService comparisonService;

	@PostMapping("/jobs/{jobId}/comparisons")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public ComparisonResponse create(@AuthenticationPrincipal AuthUser caller, @PathVariable String jobId,
			@Valid @RequestBody CreateComparisonRequest request) {
		return comparisonService.create(caller, jobId, request);
	}

	@GetMapping("/jobs/{jobId}/comparisons")
	public List<ComparisonResponse> list(@AuthenticationPrincipal AuthUser caller, @PathVariable String jobId) {
		return comparisonService.listForJob(caller, jobId);
	}

	@GetMapping("/comparisons/{id}")
	public ComparisonResponse get(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return comparisonService.get(caller, id);
	}

	@PostMapping("/comparisons/{id}/retry")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public ComparisonResponse retry(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return comparisonService.retry(caller, id);
	}
}
