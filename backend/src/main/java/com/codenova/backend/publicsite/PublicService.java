package com.codenova.backend.publicsite;

import com.codenova.backend.common.PageResponse;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.company.Company;
import com.codenova.backend.company.CompanyDtos.CompanySummary;
import com.codenova.backend.job.Job;
import com.codenova.backend.job.JobDtos.JobResponse;
import com.codenova.backend.job.JobEnums.EmploymentType;
import com.codenova.backend.job.JobEnums.JobSource;
import com.codenova.backend.job.JobEnums.JobStatus;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

/**
 * Data anyone may see: open jobs and companies. A job is open when it is published and its deadline has not passed.
 * Drafts and closed jobs are reported as not found.
 */
@Service
@RequiredArgsConstructor
public class PublicService {

	private static final int MAX_QUERY_LENGTH = 100;

	private final MongoTemplate mongo;

	public record JobFilters(String q, String companyId, String category, String location,
			EmploymentType employmentType) {
	}

	public record PublicCompany(String id, String name, String logoUrl, String description, String industry,
			String website, String location, String contactEmail, long openJobs) {

		static PublicCompany from(Company c, long openJobs) {
			return new PublicCompany(c.getId(), c.getName(), c.getLogoUrl(), c.getDescription(), c.getIndustry(),
					c.getWebsite(), c.getLocation(), c.getContactEmail(), openJobs);
		}
	}

	public record CompanyDetails(PublicCompany company, List<JobResponse> jobs) {
	}

	/** Open jobs, newest first. Lists leave out the requirements; the details page has them. */
	public PageResponse<JobResponse> searchJobs(JobFilters filters, int page, int size) {
		List<Criteria> criteria = new ArrayList<>(List.of(openJobs()));
		if (hasText(filters.q())) {
			String pattern = literal(filters.q().strip(), MAX_QUERY_LENGTH);
			criteria.add(new Criteria().orOperator(Criteria.where("title").regex(pattern, "i"),
					Criteria.where("description").regex(pattern, "i"), Criteria.where("companyName").regex(pattern, "i"),
					Criteria.where("requiredSkills").regex(pattern, "i"), Criteria.where("preferredSkills").regex(pattern, "i")));
		}
		if (hasText(filters.companyId())) {
			criteria.add(Criteria.where("companyId").is(filters.companyId()));
		}
		if (hasText(filters.category())) {
			criteria.add(Criteria.where("category").regex("^" + literal(filters.category().strip(), 100) + "$", "i"));
		}
		if (hasText(filters.location())) {
			criteria.add(Criteria.where("location").regex(literal(filters.location().strip(), 100), "i"));
		}
		if (filters.employmentType() != null) {
			criteria.add(Criteria.where("employmentType").is(filters.employmentType().name()));
		}
		Query query = Query.query(new Criteria().andOperator(criteria.toArray(Criteria[]::new)))
				.with(Sort.by(Sort.Direction.DESC, "publishedAt"));
		long total = mongo.count(query, Job.class);
		query.skip((long) page * size).limit(size);
		query.fields().exclude("requirements", "requirementsError", "contentHash", "ownerId");
		List<Job> jobs = mongo.find(query, Job.class);
		Map<String, Company> companies = companies(jobs.stream().map(Job::getCompanyId).toList());
		List<JobResponse> items = jobs.stream()
				.map(j -> JobResponse.from(j, CompanySummary.from(companies.get(j.getCompanyId())), null, null))
				.toList();
		return new PageResponse<>(items, page, size, total);
	}

	public JobResponse getJob(String id) {
		Job job = findOpenJob(id);
		Company company = mongo.findById(job.getCompanyId(), Company.class);
		return JobResponse.from(job, CompanySummary.from(company), null, null);
	}

	/** An open job, or 404. Used by applications too. */
	public Job findOpenJob(String id) {
		Job job = mongo.findOne(Query.query(new Criteria().andOperator(Criteria.where("_id").is(id), openJobs())), Job.class);
		if (job == null) {
			throw ApiException.notFound("Job");
		}
		return job;
	}

	/** Companies with their number of open jobs; companies with open jobs first. */
	public List<PublicCompany> listCompanies() {
		Map<String, Long> openJobs = openJobCounts();
		return mongo.findAll(Company.class).stream()
				.map(c -> PublicCompany.from(c, openJobs.getOrDefault(c.getId(), 0L)))
				.sorted(Comparator.comparingLong(PublicCompany::openJobs).reversed()
						.thenComparing(PublicCompany::name, String.CASE_INSENSITIVE_ORDER))
				.toList();
	}

	public CompanyDetails getCompany(String id) {
		Company company = mongo.findById(id, Company.class);
		if (company == null) {
			throw ApiException.notFound("Company");
		}
		List<JobResponse> jobs = searchJobs(new JobFilters(null, id, null, null, null), 0, 50).items();
		return new CompanyDetails(PublicCompany.from(company, jobs.size()), jobs);
	}

	private static Criteria openJobs() {
		return new Criteria().andOperator(Criteria.where("source").is(JobSource.COMPANY.name()),
				Criteria.where("status").is(JobStatus.PUBLISHED.name()),
				new Criteria().orOperator(Criteria.where("deadline").is(null), Criteria.where("deadline").gte(LocalDate.now())));
	}

	private Map<String, Long> openJobCounts() {
		Map<String, Long> counts = new HashMap<>();
		Aggregation aggregation = Aggregation.newAggregation(Aggregation.match(openJobs()),
				Aggregation.group("companyId").count().as("count"));
		for (Document row : mongo.aggregate(aggregation, Job.class, Document.class)) {
			counts.put(row.getString("_id"), ((Number) row.get("count")).longValue());
		}
		return counts;
	}

	private Map<String, Company> companies(List<String> ids) {
		return mongo.find(Query.query(Criteria.where("_id").in(ids.stream().distinct().toList())), Company.class).stream()
				.collect(Collectors.toMap(Company::getId, Function.identity()));
	}

	/** Escapes regex characters so user input is matched as plain text. */
	static String literal(String value, int maxLength) {
		String limited = value.length() > maxLength ? value.substring(0, maxLength) : value;
		return limited.replaceAll("[\\\\^$.|?*+()\\[\\]{}]", "\\\\$0");
	}

	private static boolean hasText(String value) {
		return value != null && !value.isBlank();
	}
}
