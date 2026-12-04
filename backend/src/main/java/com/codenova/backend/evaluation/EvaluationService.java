package com.codenova.backend.evaluation;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.cv.CvService;
import com.codenova.backend.evaluation.Evaluation.Source;
import com.codenova.backend.evaluation.EvaluationDtos.EvaluationResponse;
import com.codenova.backend.evaluation.EvaluationDtos.RejectedFile;
import com.codenova.backend.evaluation.EvaluationDtos.UploadResult;
import com.codenova.backend.job.Job;
import com.codenova.backend.job.RecruiterJobService;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Candidates of a company job. Every query checks that the job belongs to the caller; anything else is reported as
 * not found.
 */
@Service
@RequiredArgsConstructor
public class EvaluationService {

	public static final int MAX_FILES = 10;

	private final MongoTemplate mongo;
	private final RecruiterJobService jobs;
	private final CvService cvService;
	private final TaskPublisher publisher;
	private final TaskStateStore states;

	/**
	 * Accepts each valid file as a candidate and evaluates it in the background. A bad file is reported in
	 * {@code rejected} and does not stop the others.
	 */
	public UploadResult upload(AuthUser caller, String jobId, List<MultipartFile> files) {
		Job job = jobs.findOwn(caller, jobId);
		if (files == null || files.isEmpty() || files.size() > MAX_FILES) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR",
					"Upload between 1 and " + MAX_FILES + " files.", Map.of("files", "1 to " + MAX_FILES + " files"));
		}
		List<EvaluationResponse> accepted = new ArrayList<>();
		List<RejectedFile> rejected = new ArrayList<>();
		for (MultipartFile file : files) {
			String fileName = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
			Cv cv;
			try {
				cv = mongo.insert(cvService.newCv(caller, jobId, file));
			}
			catch (ApiException e) {
				rejected.add(new RejectedFile(fileName, e.getCode(), e.getMessage()));
				continue;
			}
			catch (DuplicateKeyException e) {
				rejected.add(new RejectedFile(fileName, "DUPLICATE_CV", "This CV was already uploaded for this job."));
				continue;
			}
			Evaluation evaluation = new Evaluation();
			evaluation.setJobId(jobId);
			evaluation.setCompanyId(job.getCompanyId());
			evaluation.setRecruiterId(caller.id());
			evaluation.setCvId(cv.getId());
			evaluation.setSource(Source.DIRECT_UPLOAD);
			evaluation.setFileName(cv.getFileName());
			evaluation.setCandidateName(EvaluationProcessor.candidateName(cv, cv.getFileName()));
			evaluation.setStatus(TaskStatus.PENDING);
			evaluation.setCreatedAt(Instant.now());
			evaluation.setUpdatedAt(evaluation.getCreatedAt());
			evaluation = mongo.insert(evaluation);
			queue(evaluation);
			accepted.add(EvaluationResponse.from(evaluation, cv, job));
		}
		return new UploadResult(accepted, rejected);
	}

	/**
	 * Creates and queues the recruiter's evaluation of an applicant's CV. The CV is not copied: the evaluation points to
	 * it. An evaluation that already exists for this job and CV is reused.
	 */
	public Evaluation createForApplication(Job job, Cv cv, String applicationId) {
		Evaluation evaluation = new Evaluation();
		evaluation.setJobId(job.getId());
		evaluation.setCompanyId(job.getCompanyId());
		evaluation.setRecruiterId(job.getOwnerId());
		evaluation.setCvId(cv.getId());
		evaluation.setSource(Source.APPLICATION);
		evaluation.setApplicationId(applicationId);
		evaluation.setFileName(cv.getFileName());
		evaluation.setCandidateName(EvaluationProcessor.candidateName(cv, cv.getFileName()));
		evaluation.setStatus(TaskStatus.PENDING);
		evaluation.setCreatedAt(Instant.now());
		evaluation.setUpdatedAt(evaluation.getCreatedAt());
		try {
			evaluation = mongo.insert(evaluation);
		}
		catch (DuplicateKeyException e) {
			return mongo.findOne(Query.query(Criteria.where("jobId").is(job.getId()).and("cvId").is(cv.getId())),
					Evaluation.class);
		}
		queue(evaluation);
		return evaluation;
	}

	/** All candidates of the job: completed ones by coverage (highest first), then the rest, newest first. */
	public List<EvaluationResponse> listForJob(AuthUser caller, String jobId) {
		Job job = jobs.findOwn(caller, jobId);
		List<Evaluation> evaluations = mongo.find(Query.query(Criteria.where("jobId").is(jobId)), Evaluation.class);
		Map<String, Cv> cvs = cvsWithoutFile(evaluations.stream().map(Evaluation::getCvId).toList());
		return evaluations.stream()
				.sorted(Comparator.comparing((Evaluation e) -> e.getScore() == null ? -1 : e.getScore().coverage())
						.reversed().thenComparing(Evaluation::getCreatedAt, Comparator.reverseOrder()))
				.map(e -> EvaluationResponse.from(e, cvs.get(e.getCvId()), job))
				.toList();
	}

	public EvaluationResponse get(AuthUser caller, String id) {
		Evaluation evaluation = findOwn(caller, id);
		return toResponse(evaluation);
	}

	public Cv getCvFile(AuthUser caller, String id) {
		Evaluation evaluation = findOwn(caller, id);
		Query query = Query.query(Criteria.where("_id").is(evaluation.getCvId()));
		query.fields().include("fileName", "contentType", "file");
		Cv cv = mongo.findOne(query, Cv.class);
		if (cv == null) {
			throw ApiException.notFound("CV");
		}
		return cv;
	}

	/** Runs a failed evaluation again, or an outdated one against the job's new requirements. */
	public EvaluationResponse retry(AuthUser caller, String id) {
		Evaluation evaluation = findOwn(caller, id);
		Job job = mongo.findById(evaluation.getJobId(), Job.class);
		boolean restarted = EvaluationDtos.isOutdated(evaluation, job)
				? mongo.updateFirst(Query.query(Criteria.where("_id").is(id).and("status").is(TaskStatus.COMPLETED.name())),
						new Update().set("status", TaskStatus.PENDING.name()).unset("error").unset("matches")
								.unset("score").unset("requirementsVersion").set("updatedAt", Instant.now()),
						Evaluation.class).getModifiedCount() == 1
				: states.transition(EvaluationProcessor.FIELD, id, TaskStatus.PENDING, TaskStatus.FAILED);
		if (!restarted) {
			throw ApiException.conflict("INVALID_STATE", "Only a failed or outdated evaluation can be run again.");
		}
		Evaluation reloaded = mongo.findById(id, Evaluation.class);
		queue(reloaded);
		return toResponse(reloaded);
	}

	/** Removes a directly uploaded candidate and its CV. Candidates who applied are kept with their application. */
	public void delete(AuthUser caller, String id) {
		Evaluation evaluation = findOwn(caller, id);
		if (evaluation.getSource() != Source.DIRECT_UPLOAD) {
			throw ApiException.conflict("INVALID_STATE", "Only directly uploaded candidates can be deleted.");
		}
		mongo.remove(Query.query(Criteria.where("_id").is(id)), Evaluation.class);
		mongo.remove(Query.query(Criteria.where("_id").is(evaluation.getCvId()).and("ownerId").is(caller.id())
				.and("jobId").is(evaluation.getJobId())), Cv.class);
	}

	/** One of the caller's evaluations, or 404. */
	public Evaluation findOwn(AuthUser caller, String id) {
		Evaluation evaluation = mongo.findOne(
				Query.query(Criteria.where("_id").is(id).and("recruiterId").is(caller.id())), Evaluation.class);
		if (evaluation == null) {
			throw ApiException.notFound("Evaluation");
		}
		return evaluation;
	}

	/** Completed evaluations of the job, in the order of the given ids; all of them when ids is empty. */
	public List<Evaluation> findCompletedForJob(String jobId, List<String> ids) {
		Criteria criteria = Criteria.where("jobId").is(jobId).and("status").is(TaskStatus.COMPLETED.name());
		if (ids != null && !ids.isEmpty()) {
			criteria = criteria.and("_id").in(ids);
		}
		return mongo.find(Query.query(criteria), Evaluation.class);
	}

	public Map<String, Cv> cvsWithoutFile(List<String> cvIds) {
		Query query = Query.query(Criteria.where("_id").in(cvIds));
		query.fields().exclude("file", "text");
		return mongo.find(query, Cv.class).stream().collect(Collectors.toMap(Cv::getId, Function.identity()));
	}

	private EvaluationResponse toResponse(Evaluation evaluation) {
		Cv cv = cvsWithoutFile(List.of(evaluation.getCvId())).get(evaluation.getCvId());
		return EvaluationResponse.from(evaluation, cv, mongo.findById(evaluation.getJobId(), Job.class));
	}

	private void queue(Evaluation evaluation) {
		if (!publisher.tryPublish(TaskType.EVALUATION, evaluation.getId())) {
			states.fail(EvaluationProcessor.FIELD, evaluation.getId(), TaskPublisher.QUEUE_UNAVAILABLE);
			evaluation.setStatus(TaskStatus.FAILED);
			evaluation.setError(TaskPublisher.QUEUE_UNAVAILABLE);
		}
	}
}
