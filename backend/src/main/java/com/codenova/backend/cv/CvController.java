package com.codenova.backend.cv;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.PageResponse;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/cvs")
@RequiredArgsConstructor
public class CvController {

	private final CvService cvService;

	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.ACCEPTED)
	public CvResponse upload(@AuthenticationPrincipal AuthUser caller, @RequestPart("file") MultipartFile file) {
		return cvService.upload(caller, file);
	}

	@GetMapping
	public PageResponse<CvResponse> list(@AuthenticationPrincipal AuthUser caller,
			@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
		return cvService.list(caller, Math.max(page, 0), Math.clamp(size, 1, 50));
	}

	@GetMapping("/{id}")
	public CvResponse get(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return cvService.get(caller, id);
	}

	@GetMapping("/{id}/file")
	public ResponseEntity<byte[]> file(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		Cv cv = cvService.getFile(caller, id);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(cv.getContentType()))
				.header(HttpHeaders.CONTENT_DISPOSITION,
						ContentDisposition.inline().filename(cv.getFileName()).build().toString())
				.header("X-Content-Type-Options", "nosniff")
				.body(cv.getFile());
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		cvService.delete(caller, id);
	}

	@PostMapping("/{id}/retry")
	@ResponseStatus(HttpStatus.ACCEPTED)
	public CvResponse retry(@AuthenticationPrincipal AuthUser caller, @PathVariable String id) {
		return cvService.retry(caller, id);
	}
}
