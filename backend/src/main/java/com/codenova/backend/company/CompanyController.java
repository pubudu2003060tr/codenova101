package com.codenova.backend.company;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.company.CompanyDtos.CompanyRequest;
import com.codenova.backend.company.CompanyDtos.CompanyResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/recruiter/company")
@RequiredArgsConstructor
public class CompanyController {

	private final CompanyService companyService;

	@GetMapping
	public CompanyResponse get(@AuthenticationPrincipal AuthUser caller) {
		return companyService.get(caller);
	}

	@PutMapping
	public CompanyResponse upsert(@AuthenticationPrincipal AuthUser caller, @Valid @RequestBody CompanyRequest request) {
		return companyService.upsert(caller, request);
	}
}
