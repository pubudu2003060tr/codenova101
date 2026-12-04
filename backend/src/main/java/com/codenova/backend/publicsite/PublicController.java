package com.codenova.backend.publicsite;

import com.codenova.backend.common.PageResponse;
import com.codenova.backend.job.JobDtos.JobResponse;
import com.codenova.backend.job.JobEnums.EmploymentType;
import com.codenova.backend.publicsite.PublicService.CompanyDetails;
import com.codenova.backend.publicsite.PublicService.JobFilters;
import com.codenova.backend.publicsite.PublicService.PublicCompany;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** No login needed. */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicController {

	private final PublicService publicService;

	@GetMapping("/jobs")
	public PageResponse<JobResponse> jobs(@RequestParam(required = false) String q,
			@RequestParam(required = false) String companyId, @RequestParam(required = false) String category,
			@RequestParam(required = false) String location,
			@RequestParam(required = false) EmploymentType employmentType,
			@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
		return publicService.searchJobs(new JobFilters(q, companyId, category, location, employmentType),
				Math.max(page, 0), Math.clamp(size, 1, 50));
	}

	@GetMapping("/jobs/{id}")
	public JobResponse job(@PathVariable String id) {
		return publicService.getJob(id);
	}

	@GetMapping("/companies")
	public List<PublicCompany> companies() {
		return publicService.listCompanies();
	}

	@GetMapping("/companies/{id}")
	public CompanyDetails company(@PathVariable String id) {
		return publicService.getCompany(id);
	}
}
