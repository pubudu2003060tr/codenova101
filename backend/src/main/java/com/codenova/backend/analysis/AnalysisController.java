package com.codenova.backend.analysis;

import com.codenova.backend.analysis.AnalysisDtos.AnalysisResponse;
import com.codenova.backend.analysis.AnalysisDtos.CreateAnalysisRequest;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analyses")
@RequiredArgsConstructor
public class AnalysisController {

	private final AnalysisService analysisService;

	/** 202 when a new analysis starts; 200 when the same CV and job already have one. */
	@PostMapping
	public ResponseEntity<AnalysisResponse> create(@AuthenticationPrincipal AuthUser caller,
			@Valid @RequestBody CreateAnalysisRequest request) {
		AnalysisService.CreateResult result = analysisService.create(caller, request);
		return ResponseEntity.status(result.created() ? HttpStatus.ACCEPTED : HttpStatus.OK).body(result.analysis());
	}

	@GetMapping
	public PageResponse<AnalysisResponse> list(@AuthenticationPrincipal AuthUser caller,
			@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
		return analysisService.list(caller, Math.max(page, 0), Math.clamp(size, 1, 50));
	}

	@GetMapping("/{id}")
	public AnalysisResponse get(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return analysisService.get(caller, id);
	}

	@PostMapping("/{id}/retry")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public AnalysisResponse retry(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return analysisService.retry(caller, id);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		analysisService.delete(caller, id);
	}
}
