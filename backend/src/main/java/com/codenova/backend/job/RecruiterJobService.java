package com.codenova.backend.job;

import com.codenova.backend.application.Application;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.Texts;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.company.Company;
import com.codenova.backend.company.CompanyDtos.CompanySummary;
import com.codenova.backend.company.CompanyService;
import com.codenova.backend.evaluation.Evaluation;
import com.codenova.backend.job.JobDtos.JobRequest;
import com.codenova.backend.job.JobDtos.JobResponse;
import com.codenova.backend.job.JobEnums.JobSource;
import com.codenova.backend.job.JobEnums.JobStatus;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/**
 * Jobs of the recruiter's company. A job starts as DRAFT and its requirements are extracted straight away, so a
 * draft that is never published works as a job description for direct CV evaluation.
 */
@Service
@RequiredArgsConstructor
public class RecruiterJobService {

	private final MongoTemplate mongo;
	private final CompanyService companyService;
	private final TaskPublisher publisher;
	private final TaskStateStore states;

	public JobResponse create(AuthUser caller, JobRequest request) {
		Company company = companyService.requireOwn(caller);
		Job job = new Job();
		job.setSource(JobSource.COMPANY);
		job.setOwnerId(caller.id());
		job.setCompanyId(company.getId());
		job.setCompanyName(company.getName());
		apply(job, request);
		job.setStatus(JobStatus.DRAFT);
		job.setRequirementsStatus(TaskStatus.PENDING);
		job.setRequirementsVersion(1);
		job.setCreatedAt(Instant.now());
		job.setUpdatedAt(job.getCreatedAt());
		job = mongo.insert(job);
		queueRequirements(job);
		return toResponse(job, company, 0L, 0L);
	}

	public List<JobResponse> list(AuthUser caller) {
		Company company = companyService.findByOwner(caller.id());
		if (company == null) {
			return List.of();
		}
		Query query = Query.query(Criteria.where("companyId").is(company.getId()).and("source").is(JobSource.COMPANY.name()))
				.with(Sort.by(Sort.Direction.DESC, "createdAt"));
		query.fields().exclude("requirements");
		List<Job> jobs = mongo.find(query, Job.class);
		List<String> ids = jobs.stream().map(Job::getId).toList();
		Map<String, Long> candidates = countsByJob(ids, Evaluation.class);
		Map<String, Long> applications = countsByJob(ids, Application.class);
		return jobs.stream().map(j -> toResponse(j, company, applications.getOrDefault(j.getId(), 0L),
				candidates.getOrDefault(j.getId(), 0L))).toList();
	}

	public JobResponse get(AuthUser caller, String id) {
		Job job = findOwn(caller, id);
		return toResponse(job, companyService.findByOwner(caller.id()),
				countsByJob(List.of(id), Application.class).getOrDefault(id, 0L),
				countsByJob(List.of(id), Evaluation.class).getOrDefault(id, 0L));
	}

	/**
	 * Saves the changes. When the text the requirements come from changes, the version goes up and requirements are
	 * extracted again; evaluations built on the old version then report {@code outdated}.
	 */
	public JobResponse update(AuthUser caller, String id, JobRequest request) {
		Job job = findOwn(caller, id);
		String before = requirementsSource(job);
		int version = job.getRequirementsVersion();
		apply(job, request);
		boolean textChanged = !before.equals(requirementsSource(job));
		Update update = new Update().set("title", job.getTitle()).set("description", job.getDescription())
				.set("responsibilities", job.getResponsibilities()).set("requiredSkills", job.getRequiredSkills())
				.set("preferredSkills", job.getPreferredSkills()).set("qualifications", job.getQualifications())
				.set("experience", job.getExperience()).set("employmentType", job.getEmploymentType())
				.set("location", job.getLocation()).set("category", job.getCategory())
				.set("deadline", job.getDeadline()).set("updatedAt", Instant.now());
		if (textChanged) {
			update.set("requirementsVersion", version + 1).set("requirements", List.of())
					.set("requirementsStatus", TaskStatus.PENDING.name()).unset("requirementsError");
		}
		// Applied only if nobody else changed the text in the meantime.
		boolean saved = mongo.updateFirst(Query.query(Criteria.where("_id").is(id).and("requirementsVersion").is(version)),
				update, Job.class).getModifiedCount() == 1;
		if (!saved) {
			throw ApiException.conflict("CONFLICT", "The job was changed at the same time. Reload it and try again.");
		}
		Job updated = mongo.findById(id, Job.class);
		if (textChanged) {
			queueRequirements(updated);
		}
		return get(caller, updated.getId());
	}

	public JobResponse publish(AuthUser caller, String id) {
		Job job = findOwn(caller, id);
		if (job.getDeadline() != null && job.getDeadline().isBefore(java.time.LocalDate.now())) {
			throw ApiException.conflict("INVALID_STATE", "The deadline has passed. Change the deadline before publishing.");
		}
		Update update = new Update().set("status", JobStatus.PUBLISHED.name()).set("updatedAt", Instant.now());
		if (job.getPublishedAt() == null) {
			update.set("publishedAt", Instant.now());
		}
		changeStatus(id, update, "Only a draft or closed job can be published.", JobStatus.DRAFT, JobStatus.CLOSED);
		return get(caller, id);
	}

	public JobResponse close(AuthUser caller, String id) {
		findOwn(caller, id);
		changeStatus(id, new Update().set("status", JobStatus.CLOSED.name()).set("updatedAt", Instant.now()),
				"Only a published job can be closed.", JobStatus.PUBLISHED);
		return get(caller, id);
	}

	public JobResponse retryRequirements(AuthUser caller, String id) {
		findOwn(caller, id);
		if (!states.transition(JobRequirementsService.FIELD, id, TaskStatus.PENDING, TaskStatus.FAILED)) {
			throw ApiException.conflict("INVALID_STATE", "Only failed requirements can be retried.");
		}
		queueRequirements(mongo.findById(id, Job.class));
		return get(caller, id);
	}

	/** One of the caller's company jobs, or 404. */
	public Job findOwn(AuthUser caller, String id) {
		Job job = mongo.findOne(Query.query(Criteria.where("_id").is(id).and("ownerId").is(caller.id())
				.and("source").is(JobSource.COMPANY.name())), Job.class);
		if (job == null) {
			throw ApiException.notFound("Job");
		}
		return job;
	}

	private void changeStatus(String id, Update update, String message, JobStatus... from) {
		List<String> allowed = java.util.Arrays.stream(from).map(Enum::name).toList();
		boolean changed = mongo.updateFirst(Query.query(Criteria.where("_id").is(id).and("status").in(allowed)), update,
				Job.class).getModifiedCount() == 1;
		if (!changed) {
			throw ApiException.conflict("INVALID_STATE", message);
		}
	}

	private void queueRequirements(Job job) {
		if (!publisher.tryPublish(TaskType.JOB_REQUIREMENTS, job.getId())) {
			states.fail(JobRequirementsService.FIELD, job.getId(), TaskPublisher.QUEUE_UNAVAILABLE);
			job.setRequirementsStatus(TaskStatus.FAILED);
			job.setRequirementsError(TaskPublisher.QUEUE_UNAVAILABLE);
		}
	}

	/** Number of documents per job id in the collection of the given type (evaluations or applications). */
	private Map<String, Long> countsByJob(Collection<String> jobIds, Class<?> type) {
		Map<String, Long> counts = new HashMap<>();
		if (jobIds.isEmpty()) {
			return counts;
		}
		Aggregation aggregation = Aggregation.newAggregation(Aggregation.match(Criteria.where("jobId").in(jobIds)),
				Aggregation.group("jobId").count().as("count"));
		for (Document row : mongo.aggregate(aggregation, type, Document.class)) {
			counts.put(row.getString("_id"), ((Number) row.get("count")).longValue());
		}
		return counts;
	}

	private static JobResponse toResponse(Job job, Company company, Long applicationCount, Long candidateCount) {
		return JobResponse.from(job, CompanySummary.from(company), applicationCount, candidateCount);
	}

	private static void apply(Job job, JobRequest r) {
		job.setTitle(Texts.clean(r.title(), 150));
		job.setDescription(r.description().strip());
		job.setResponsibilities(blankToNull(r.responsibilities()));
		job.setRequiredSkills(skills(r.requiredSkills()));
		job.setPreferredSkills(skills(r.preferredSkills()));
		job.setQualifications(blankToNull(r.qualifications()));
		job.setExperience(blankToNull(r.experience()));
		job.setEmploymentType(r.employmentType());
		job.setLocation(blankToNull(r.location()));
		job.setCategory(blankToNull(r.category()));
		job.setDeadline(r.deadline());
	}

	/** The fields requirement extraction reads; a change to any of them needs new requirements. */
	private static String requirementsSource(Job j) {
		return String.join("\n", Objects.toString(j.getTitle(), ""), Objects.toString(j.getDescription(), ""),
				Objects.toString(j.getResponsibilities(), ""), String.join(",", skills(j.getRequiredSkills())),
				String.join(",", skills(j.getPreferredSkills())), Objects.toString(j.getQualifications(), ""),
				Objects.toString(j.getExperience(), ""));
	}

	/** Trimmed, without blanks and case-insensitive duplicates. */
	private static List<String> skills(List<String> values) {
		List<String> result = new ArrayList<>();
		if (values == null) {
			return result;
		}
		for (String value : values) {
			String clean = Texts.clean(value, 80);
			if (clean != null && !clean.isBlank()
					&& result.stream().noneMatch(existing -> existing.equalsIgnoreCase(clean))) {
				result.add(clean);
			}
		}
		return result;
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.strip();
	}
}
