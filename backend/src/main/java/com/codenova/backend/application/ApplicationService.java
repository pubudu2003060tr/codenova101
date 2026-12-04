package com.codenova.backend.application;

import com.codenova.backend.application.Application.Status;
import com.codenova.backend.application.ApplicationDtos.ApplicantInfo;
import com.codenova.backend.application.ApplicationDtos.ApplicationResponse;
import com.codenova.backend.application.ApplicationDtos.CvInfo;
import com.codenova.backend.application.ApplicationDtos.JobInfo;
import com.codenova.backend.application.ApplicationDtos.RecruiterApplicationResponse;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.auth.User;
import com.codenova.backend.common.PageResponse;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.cv.CvService;
import com.codenova.backend.evaluation.Evaluation;
import com.codenova.backend.evaluation.EvaluationService;
import com.codenova.backend.job.Job;
import com.codenova.backend.job.JobEnums.JobSource;
import com.codenova.backend.job.JobEnums.JobStatus;
import com.codenova.backend.job.RecruiterJobService;
import com.codenova.backend.notification.EmailNotifier;
import com.codenova.backend.publicsite.PublicService;
import com.codenova.backend.realtime.RealtimeNotifier;
import com.codenova.backend.realtime.StatusEvent;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Applying to jobs (applicant) and reviewing applications (recruiter). Applying is always an explicit action; analysing
 * a CV never submits it.
 */
@Service
@RequiredArgsConstructor
public class ApplicationService {

	private final MongoTemplate mongo;
	private final PublicService publicService;
	private final CvService cvService;
	private final EvaluationService evaluationService;
	private final RecruiterJobService recruiterJobs;
	private final RealtimeNotifier notifier;
	private final EmailNotifier emails;

	/** Submits the CV to an open job and starts the recruiter's evaluation of it. */
	public ApplicationResponse apply(AuthUser caller, String jobId, String cvId) {
		Job job = findJobToApply(jobId);
		Cv cv = cvService.findOwned(caller, cvId);
		if (cv.getStatus() != TaskStatus.COMPLETED) {
			throw ApiException.conflict("NOT_READY", "Wait until your CV has been processed, then apply.");
		}
		Application application = new Application();
		application.setJobId(job.getId());
		application.setCompanyId(job.getCompanyId());
		application.setRecruiterId(job.getOwnerId());
		application.setApplicantId(caller.id());
		application.setCvId(cv.getId());
		application.setStatus(Status.SUBMITTED);
		application.setAppliedAt(Instant.now());
		application.setUpdatedAt(application.getAppliedAt());
		try {
			application = mongo.insert(application);
		}
		catch (DuplicateKeyException e) {
			Application existing = mongo.findOne(Query.query(Criteria.where("jobId").is(job.getId())
					.and("applicantId").is(caller.id())), Application.class);
			throw new ApiException(HttpStatus.CONFLICT, "ALREADY_APPLIED", "You have already applied for this job.",
					existing == null ? Map.of() : Map.of("applicationId", existing.getId()));
		}
		Evaluation evaluation = evaluationService.createForApplication(job, cv, application.getId());
		mongo.updateFirst(Query.query(Criteria.where("_id").is(application.getId())),
				new Update().set("evaluationId", evaluation.getId()), Application.class);
		application.setEvaluationId(evaluation.getId());
		notifier.notifyUser(job.getOwnerId(),
				StatusEvent.of("APPLICATION", application.getId(), Status.SUBMITTED, job.getId(), null));
		emails.applicationSubmitted(application, job);
		return toApplicantResponse(application, job, cv);
	}

	/** The applicant's applications, newest first; optionally only the one for a job. */
	public PageResponse<ApplicationResponse> listOwn(AuthUser caller, String jobId, int page, int size) {
		Criteria criteria = Criteria.where("applicantId").is(caller.id());
		if (jobId != null && !jobId.isBlank()) {
			criteria = criteria.and("jobId").is(jobId);
		}
		Query query = Query.query(criteria).with(Sort.by(Sort.Direction.DESC, "appliedAt"));
		long total = mongo.count(query, Application.class);
		query.skip((long) page * size).limit(size);
		List<Application> applications = mongo.find(query, Application.class);
		Map<String, Job> jobs = byId(applications.stream().map(Application::getJobId).toList(), Job.class, Job::getId,
				"title", "companyName", "status");
		Map<String, Cv> cvs = byId(applications.stream().map(Application::getCvId).toList(), Cv.class, Cv::getId,
				"fileName");
		List<ApplicationResponse> items = applications.stream()
				.map(a -> toApplicantResponse(a, jobs.get(a.getJobId()), cvs.get(a.getCvId()))).toList();
		return new PageResponse<>(items, page, size, total);
	}

	/** Applications for one of the recruiter's jobs, newest first. */
	public List<RecruiterApplicationResponse> listForJob(AuthUser caller, String jobId) {
		recruiterJobs.findOwn(caller, jobId);
		List<Application> applications = mongo.find(Query.query(Criteria.where("jobId").is(jobId)
				.and("recruiterId").is(caller.id())).with(Sort.by(Sort.Direction.DESC, "appliedAt")), Application.class);
		return toRecruiterResponses(applications);
	}

	/** Moves an application to another status and tells the applicant. Going back to SUBMITTED is not allowed. */
	public RecruiterApplicationResponse changeStatus(AuthUser caller, String id, Status status) {
		if (status == Status.SUBMITTED) {
			throw ApiException.badRequest("VALIDATION_ERROR", "An application cannot be set back to SUBMITTED.");
		}
		Application application = mongo.findOne(Query.query(Criteria.where("_id").is(id)
				.and("recruiterId").is(caller.id())), Application.class);
		if (application == null) {
			throw ApiException.notFound("Application");
		}
		if (application.getStatus() != status) {
			mongo.updateFirst(Query.query(Criteria.where("_id").is(id)),
					new Update().set("status", status.name()).set("updatedAt", Instant.now()), Application.class);
			application.setStatus(status);
			application.setUpdatedAt(Instant.now());
			notifier.notifyUser(application.getApplicantId(),
					StatusEvent.of("APPLICATION", application.getId(), status, application.getJobId(), null));
			emails.statusChanged(application, mongo.findById(application.getJobId(), Job.class));
		}
		return toRecruiterResponses(List.of(application)).getFirst();
	}

	/** Open jobs can be applied to; a closed one gets a clear message; drafts and unknown ids are not found. */
	private Job findJobToApply(String jobId) {
		try {
			return publicService.findOpenJob(jobId);
		}
		catch (ApiException notOpen) {
			Job job = mongo.findById(jobId, Job.class);
			boolean visible = job != null && job.getSource() == JobSource.COMPANY && job.getStatus() != JobStatus.DRAFT;
			if (visible) {
				throw ApiException.conflict("JOB_CLOSED", "This job is no longer accepting applications.");
			}
			throw notOpen;
		}
	}

	private List<RecruiterApplicationResponse> toRecruiterResponses(List<Application> applications) {
		Map<String, User> users = byId(applications.stream().map(Application::getApplicantId).toList(), User.class,
				User::getId, "name", "email", "title", "phone", "links");
		Map<String, Cv> cvs = byId(applications.stream().map(Application::getCvId).toList(), Cv.class, Cv::getId,
				"fileName");
		Map<String, Evaluation> evaluations = byId(applications.stream().map(Application::getEvaluationId)
				.filter(java.util.Objects::nonNull).toList(), Evaluation.class, Evaluation::getId, "status", "score");
		return applications.stream().map(a -> {
			User u = users.get(a.getApplicantId());
			Cv cv = cvs.get(a.getCvId());
			Evaluation e = a.getEvaluationId() == null ? null : evaluations.get(a.getEvaluationId());
			ApplicantInfo applicant = u == null ? null : new ApplicantInfo(u.getId(), u.getName(), u.getEmail(),
					u.getTitle(), u.getPhone(), u.getLinks() == null ? List.of() : u.getLinks());
			return new RecruiterApplicationResponse(a.getId(), a.getStatus(), a.getAppliedAt(), a.getUpdatedAt(),
					applicant, new CvInfo(a.getCvId(), cv == null ? null : cv.getFileName()), a.getEvaluationId(),
					e == null ? null : e.getStatus(), e == null || e.getScore() == null ? null : e.getScore().coverage());
		}).toList();
	}

	private static ApplicationResponse toApplicantResponse(Application a, Job job, Cv cv) {
		JobInfo jobInfo = new JobInfo(a.getJobId(), job == null ? null : job.getTitle(),
				job == null ? null : job.getCompanyName(), job == null ? null : job.getStatus());
		return new ApplicationResponse(a.getId(), a.getStatus(), a.getAppliedAt(), a.getUpdatedAt(), jobInfo,
				new CvInfo(a.getCvId(), cv == null ? null : cv.getFileName()));
	}

	private <T> Map<String, T> byId(Collection<String> ids, Class<T> type, Function<T, String> idOf, String... fields) {
		Query query = Query.query(Criteria.where("_id").in(ids.stream().distinct().toList()));
		query.fields().include(fields);
		return mongo.find(query, type).stream().collect(Collectors.toMap(idOf, Function.identity()));
	}
}
