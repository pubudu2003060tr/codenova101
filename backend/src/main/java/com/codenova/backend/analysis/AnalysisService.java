package com.codenova.backend.analysis;

import com.codenova.backend.analysis.AnalysisDtos.AnalysisResponse;
import com.codenova.backend.analysis.AnalysisDtos.CreateAnalysisRequest;
import com.codenova.backend.analysis.AnalysisDtos.CvSummary;
import com.codenova.backend.analysis.AnalysisDtos.JobSummary;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.PageResponse;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.cv.CvService;
import com.codenova.backend.job.Job;
import com.codenova.backend.job.JobEnums.JobSource;
import com.codenova.backend.job.JobEnums.JobStatus;
import com.codenova.backend.job.JobRequirementsService;
import com.codenova.backend.roadmap.Roadmap;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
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

/** Applicant gap analyses. Every query is limited to the caller's own analyses. */
@Service
@RequiredArgsConstructor
public class AnalysisService {

	private final MongoTemplate mongo;
	private final CvService cvService;
	private final JobRequirementsService jobRequirements;
	private final TaskPublisher publisher;
	private final TaskStateStore states;

	/** The result and whether a new analysis was started (false when an existing one is returned). */
	public record CreateResult(AnalysisResponse analysis, boolean created) {
	}

	public CreateResult create(AuthUser caller, CreateAnalysisRequest request) {
		if ((request.jobId() == null) == (request.customJob() == null)) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Choose a published job or enter a job description.",
					Map.of("jobId", "Provide either jobId or customJob, not both."));
		}
		Cv cv = cvService.findOwned(caller, request.cvId());
		Job job = request.jobId() != null ? findAnalysableJob(caller, request.jobId())
				: jobRequirements.findOrCreateCustomJob(caller.id(), request.customJob().title(),
						request.customJob().description());

		Analysis existing = findByCvAndJob(cv.getId(), job.getId());
		if (existing != null) {
			if (isOutdated(existing, job) && restart(existing.getId())) {
				existing = mongo.findById(existing.getId(), Analysis.class);
			}
			return new CreateResult(toResponse(existing, cv, job), false);
		}

		Analysis analysis = new Analysis();
		analysis.setApplicantId(caller.id());
		analysis.setCvId(cv.getId());
		analysis.setJobId(job.getId());
		analysis.setStatus(TaskStatus.PENDING);
		analysis.setCreatedAt(Instant.now());
		analysis.setUpdatedAt(analysis.getCreatedAt());
		try {
			analysis = mongo.insert(analysis);
		}
		catch (DuplicateKeyException e) {
			// The same request arrived twice at the same moment; return the one that was saved.
			return new CreateResult(toResponse(findByCvAndJob(cv.getId(), job.getId()), cv, job), false);
		}
		queue(analysis);
		return new CreateResult(toResponse(analysis, cv, job), true);
	}

	public PageResponse<AnalysisResponse> list(AuthUser caller, int page, int size) {
		Query query = Query.query(Criteria.where("applicantId").is(caller.id()))
				.with(Sort.by(Sort.Direction.DESC, "createdAt"));
		long total = mongo.count(query, Analysis.class);
		List<Analysis> analyses = mongo.find(query.skip((long) page * size).limit(size), Analysis.class);
		Map<String, Cv> cvs = byId(analyses.stream().map(Analysis::getCvId).toList(), Cv.class, Cv::getId, "fileName");
		Map<String, Job> jobs = byId(analyses.stream().map(Analysis::getJobId).toList(), Job.class, Job::getId,
				"title", "companyName", "source", "requirementsVersion");
		List<AnalysisResponse> items = analyses.stream()
				.map(a -> toResponse(a, cvs.get(a.getCvId()), jobs.get(a.getJobId()))).toList();
		return new PageResponse<>(items, page, size, total);
	}

	public AnalysisResponse get(AuthUser caller, String id) {
		Analysis analysis = findOwned(caller, id);
		return toResponse(analysis, mongo.findById(analysis.getCvId(), Cv.class),
				mongo.findById(analysis.getJobId(), Job.class));
	}

	public Analysis findOwned(AuthUser caller, String id) {
		Analysis analysis = mongo.findOne(
				Query.query(Criteria.where("_id").is(id).and("applicantId").is(caller.id())), Analysis.class);
		if (analysis == null) {
			throw ApiException.notFound("Analysis");
		}
		return analysis;
	}

	public AnalysisResponse retry(AuthUser caller, String id) {
		findOwned(caller, id);
		if (!states.transition(AnalysisProcessor.FIELD, id, TaskStatus.PENDING, TaskStatus.FAILED)) {
			throw ApiException.conflict("INVALID_STATE", "Only a failed analysis can be retried.");
		}
		Analysis analysis = mongo.findById(id, Analysis.class);
		queue(analysis);
		return get(caller, id);
	}

	public void delete(AuthUser caller, String id) {
		Analysis analysis = findOwned(caller, id);
		mongo.remove(Query.query(Criteria.where("analysisId").is(analysis.getId())), Roadmap.class);
		mongo.remove(Query.query(Criteria.where("_id").is(analysis.getId())), Analysis.class);
	}

	/** A published company job, or one of the caller's own custom jobs. */
	private Job findAnalysableJob(AuthUser caller, String jobId) {
		Job job = mongo.findById(jobId, Job.class);
		boolean visible = job != null && ((job.getSource() == JobSource.COMPANY && job.getStatus() == JobStatus.PUBLISHED)
				|| (job.getSource() == JobSource.CUSTOM && caller.id().equals(job.getOwnerId())));
		if (!visible) {
			throw ApiException.notFound("Job");
		}
		return job;
	}

	private Analysis findByCvAndJob(String cvId, String jobId) {
		return mongo.findOne(Query.query(Criteria.where("cvId").is(cvId).and("jobId").is(jobId)), Analysis.class);
	}

	/** Starts a completed analysis again because the job's requirements changed. */
	private boolean restart(String id) {
		boolean moved = mongo.updateFirst(
				Query.query(Criteria.where("_id").is(id).and("status").is(TaskStatus.COMPLETED.name())),
				new Update().set("status", TaskStatus.PENDING.name()).unset("error").unset("matches").unset("score")
						.unset("requirementsVersion").set("updatedAt", Instant.now()),
				Analysis.class).getModifiedCount() == 1;
		if (moved) {
			queue(mongo.findById(id, Analysis.class));
		}
		return moved;
	}

	private void queue(Analysis analysis) {
		if (!publisher.tryPublish(TaskType.ANALYSIS, analysis.getId())) {
			states.fail(AnalysisProcessor.FIELD, analysis.getId(), TaskPublisher.QUEUE_UNAVAILABLE);
			analysis.setStatus(TaskStatus.FAILED);
			analysis.setError(TaskPublisher.QUEUE_UNAVAILABLE);
		}
	}

	static boolean isOutdated(Analysis analysis, Job job) {
		return analysis.getStatus() == TaskStatus.COMPLETED && job != null && analysis.getRequirementsVersion() != null
				&& !Objects.equals(analysis.getRequirementsVersion(), job.getRequirementsVersion());
	}

	static AnalysisResponse toResponse(Analysis a, Cv cv, Job job) {
		CvSummary cvSummary = new CvSummary(a.getCvId(), cv == null ? null : cv.getFileName());
		JobSummary jobSummary = new JobSummary(a.getJobId(), job == null ? null : job.getTitle(),
				job == null ? null : job.getCompanyName(), job != null && job.getSource() == JobSource.CUSTOM);
		return new AnalysisResponse(a.getId(), a.getStatus(), a.getError(), a.getCreatedAt(), cvSummary, jobSummary,
				a.getScore(), a.getMatches() == null ? List.of() : a.getMatches(), orEmpty(a.getStrengths()),
				orEmpty(a.getImprovements()), orEmpty(a.getRecommendations()), orEmpty(a.getCvSuggestions()),
				isOutdated(a, job));
	}

	private <T> Map<String, T> byId(Collection<String> ids, Class<T> type, Function<T, String> idOf, String... fields) {
		Query query = Query.query(Criteria.where("_id").in(ids.stream().distinct().toList()));
		query.fields().include(fields);
		return mongo.find(query, type).stream().collect(Collectors.toMap(idOf, Function.identity()));
	}

	private static List<String> orEmpty(List<String> list) {
		return list == null ? List.of() : list;
	}
}
