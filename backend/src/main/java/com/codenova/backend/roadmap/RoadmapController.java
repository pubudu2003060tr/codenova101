package com.codenova.backend.roadmap;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.PageResponse;
import com.codenova.backend.roadmap.RoadmapService.CreateRoadmapRequest;
import com.codenova.backend.roadmap.RoadmapService.RoadmapResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class RoadmapController {

	private final RoadmapService roadmapService;

	@PostMapping("/analyses/{analysisId}/roadmaps")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public RoadmapResponse create(@AuthenticationPrincipal AuthUser caller, @PathVariable String analysisId,
			@Valid @RequestBody CreateRoadmapRequest request) {
		return roadmapService.create(caller, analysisId, request);
	}

	@GetMapping("/roadmaps")
	public PageResponse<RoadmapResponse> list(@AuthenticationPrincipal AuthUser caller,
			@RequestParam(required = false) String analysisId, @RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		return roadmapService.list(caller, analysisId, Math.max(page, 0), Math.clamp(size, 1, 50));
	}

	@GetMapping("/roadmaps/{id}")
	public RoadmapResponse get(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return roadmapService.get(caller, id);
	}

	@PostMapping("/roadmaps/{id}/retry")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public RoadmapResponse retry(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return roadmapService.retry(caller, id);
	}
}
