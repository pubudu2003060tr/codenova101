package com.codenova.backend.graph;

import com.codenova.backend.auth.AuthUser;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class GraphController {

	private final GraphService graphService;

	/** All completed, up-to-date candidates when {@code evaluationIds} is omitted. */
	@GetMapping("/api/recruiter/jobs/{jobId}/graph")
	public SkillGraph graph(@AuthenticationPrincipal AuthUser caller, @PathVariable String jobId,
			@RequestParam(required = false) List<String> evaluationIds) {
		return graphService.build(caller, jobId, evaluationIds);
	}
}
