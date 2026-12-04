package com.codenova.backend.cv;

import com.codenova.backend.analysis.Analysis;
import com.codenova.backend.application.Application;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.PageResponse;
import com.codenova.backend.common.TaskStatus;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.document.DocumentTextExtractor;
import com.codenova.backend.document.ExtractedDocument;
import com.codenova.backend.roadmap.Roadmap;
import com.codenova.backend.security.InjectionShield;
import com.codenova.backend.task.TaskPublisher;
import com.codenova.backend.task.TaskStateStore;
import com.codenova.backend.task.TaskType;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/** The applicant's own CVs. Every query is limited to the caller's CVs; anything else is reported as not found. */
@Service
@RequiredArgsConstructor
public class CvService {

	private final MongoTemplate mongo;
	private final DocumentTextExtractor extractor;
	private final InjectionShield shield;
	private final TaskPublisher publisher;
	private final TaskStateStore states;

	public CvResponse upload(AuthUser caller, MultipartFile file) {
		Cv cv = newCv(caller, null, file);
		try {
			cv = mongo.insert(cv);
		}
		catch (DuplicateKeyException e) {
			String existingId = findDuplicateId(caller.id(), null, cv.getContentHash());
			throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_CV", "You have already uploaded this file.",
					existingId == null ? Map.of() : Map.of("cvId", existingId));
		}
		queueProfile(cv);
		return CvResponse.from(cv);
	}

	/** Validates the file, extracts its text and removes injected instructions. Shared with recruiter uploads. */
	public Cv newCv(AuthUser caller, String jobId, MultipartFile file) {
		ExtractedDocument document = extractor.extract(file);
		InjectionShield.Result shielded = shield.scan(document.text());
		Cv cv = new Cv();
		cv.setOwnerId(caller.id());
		cv.setOwnerRole(caller.role());
		cv.setJobId(jobId);
		cv.setFileName(document.fileName());
		cv.setContentType(document.contentType());
		cv.setContentHash(document.contentHash());
		cv.setFile(document.bytes());
		cv.setText(shielded.text());
		cv.setTextTruncated(document.truncated());
		cv.setSecurityFlags(shielded.flags());
		cv.setStatus(TaskStatus.PENDING);
		cv.setUploadedAt(Instant.now());
		cv.setUpdatedAt(cv.getUploadedAt());
		return cv;
	}

	/** Queues profile extraction; when the queue is down the CV is marked FAILED so the user can retry. */
	public void queueProfile(Cv cv) {
		if (!publisher.tryPublish(TaskType.CV_PROFILE, cv.getId())) {
			states.fail(CvProfileService.FIELD, cv.getId(), TaskPublisher.QUEUE_UNAVAILABLE);
			cv.setStatus(TaskStatus.FAILED);
			cv.setError(TaskPublisher.QUEUE_UNAVAILABLE);
		}
	}

	public String findDuplicateId(String ownerId, String jobId, String contentHash) {
		Query query = Query.query(Criteria.where("ownerId").is(ownerId).and("jobId").is(jobId)
				.and("contentHash").is(contentHash));
		query.fields().include("_id");
		Cv existing = mongo.findOne(query, Cv.class);
		return existing == null ? null : existing.getId();
	}

	public PageResponse<CvResponse> list(AuthUser caller, int page, int size) {
		Query query = ownedQuery(caller).with(Sort.by(Sort.Direction.DESC, "uploadedAt"));
		long total = mongo.count(query, Cv.class);
		query.skip((long) page * size).limit(size);
		query.fields().exclude("file", "text");
		List<CvResponse> items = mongo.find(query, Cv.class).stream().map(CvResponse::from).toList();
		return new PageResponse<>(items, page, size, total);
	}

	public CvResponse get(AuthUser caller, String id) {
		return CvResponse.from(findOwned(caller, id));
	}

	/** Loads one of the caller's CVs without the file bytes and text, or throws 404. */
	public Cv findOwned(AuthUser caller, String id) {
		Query query = ownedQuery(caller).addCriteria(Criteria.where("_id").is(id));
		query.fields().exclude("file", "text");
		Cv cv = mongo.findOne(query, Cv.class);
		if (cv == null) {
			throw ApiException.notFound("CV");
		}
		return cv;
	}

	public Cv getFile(AuthUser caller, String id) {
		Query query = ownedQuery(caller).addCriteria(Criteria.where("_id").is(id));
		query.fields().include("fileName", "contentType", "file");
		Cv cv = mongo.findOne(query, Cv.class);
		if (cv == null) {
			throw ApiException.notFound("CV");
		}
		return cv;
	}

	/**
	 * Deletes the CV with its analyses and their roadmaps. A CV sent with an application is kept, because the company's
	 * evaluation and CV download depend on it.
	 */
	public void delete(AuthUser caller, String id) {
		Cv cv = findOwned(caller, id);
		if (mongo.exists(Query.query(Criteria.where("cvId").is(cv.getId())), Application.class)) {
			throw ApiException.conflict("CV_IN_USE", "This CV was sent with a job application, so it cannot be deleted.");
		}
		Query analyses = Query.query(Criteria.where("cvId").is(cv.getId()));
		analyses.fields().include("_id");
		List<String> analysisIds = mongo.find(analyses, Analysis.class).stream().map(Analysis::getId).toList();
		mongo.remove(Query.query(Criteria.where("analysisId").in(analysisIds)), Roadmap.class);
		mongo.remove(Query.query(Criteria.where("cvId").is(cv.getId())), Analysis.class);
		mongo.remove(Query.query(Criteria.where("_id").is(cv.getId())), Cv.class);
	}

	public CvResponse retry(AuthUser caller, String id) {
		Cv cv = findOwned(caller, id);
		if (!states.transition(CvProfileService.FIELD, id, TaskStatus.PENDING, TaskStatus.FAILED)) {
			throw ApiException.conflict("INVALID_STATE", "Only a failed CV can be retried.");
		}
		cv.setStatus(TaskStatus.PENDING);
		cv.setError(null);
		queueProfile(cv);
		return CvResponse.from(cv);
	}

	private static Query ownedQuery(AuthUser caller) {
		return Query.query(Criteria.where("ownerId").is(caller.id()).and("jobId").is(null));
	}
}
