package com.codenova.backend.evaluation;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.evaluation.EvaluationDtos.EvaluationResponse;
import com.codenova.backend.evaluation.EvaluationDtos.UploadResult;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/recruiter")
@RequiredArgsConstructor
public class EvaluationController {

	private final EvaluationService evaluationService;
	private final CandidateSearchService searchService;

	@PostMapping(path = "/jobs/{jobId}/candidates", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.ACCEPTED)
	public UploadResult upload(@AuthenticationPrincipal AuthUser caller, @PathVariable String jobId,
			@RequestPart("files") List<MultipartFile> files) {
		return evaluationService.upload(caller, jobId, files);
	}

	@GetMapping("/jobs/{jobId}/evaluations")
	public List<EvaluationResponse> list(@AuthenticationPrincipal AuthUser caller, @PathVariable String jobId) {
		return evaluationService.listForJob(caller, jobId);
	}

	@PostMapping("/jobs/{jobId}/search")
	public CandidateSearchService.SearchResponse search(@AuthenticationPrincipal AuthUser caller,
			@PathVariable String jobId, @Valid @RequestBody CandidateSearchService.SearchRequest request) {
		return searchService.search(caller, jobId, request.query());
	}

	@GetMapping("/evaluations/{id}")
	public EvaluationResponse get(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return evaluationService.get(caller, id);
	}

	@GetMapping("/evaluations/{id}/cv")
	public ResponseEntity<byte[]> cv(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		Cv cv = evaluationService.getCvFile(caller, id);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(cv.getContentType()))
				.header(HttpHeaders.CONTENT_DISPOSITION,
						ContentDisposition.inline().filename(cv.getFileName()).build().toString())
				.header("X-Content-Type-Options", "nosniff")
				.body(cv.getFile());
	}

	@PostMapping("/evaluations/{id}/retry")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public EvaluationResponse retry(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return evaluationService.retry(caller, id);
	}

	@DeleteMapping("/evaluations/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		evaluationService.delete(caller, id);
	}
}
