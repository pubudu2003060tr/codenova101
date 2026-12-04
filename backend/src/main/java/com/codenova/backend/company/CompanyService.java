package com.codenova.backend.company;

import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.common.Texts;
import com.codenova.backend.common.error.ApiException;
import com.codenova.backend.company.CompanyDtos.CompanyRequest;
import com.codenova.backend.company.CompanyDtos.CompanyResponse;
import com.codenova.backend.job.Job;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

/** The recruiter's own company profile. */
@Service
@RequiredArgsConstructor
public class CompanyService {

	private final MongoTemplate mongo;

	public CompanyResponse get(AuthUser caller) {
		Company company = findByOwner(caller.id());
		if (company == null) {
			throw ApiException.notFound("Company");
		}
		return CompanyResponse.from(company);
	}

	/** Creates the company on the first call and updates it afterwards. */
	public CompanyResponse upsert(AuthUser caller, CompanyRequest request) {
		Company company = findByOwner(caller.id());
		boolean created = company == null;
		if (created) {
			company = new Company();
			company.setOwnerId(caller.id());
			company.setCreatedAt(Instant.now());
		}
		String oldName = company.getName();
		company.setName(Texts.clean(request.name(), 150));
		company.setLogoUrl(blankToNull(request.logoUrl()));
		company.setDescription(blankToNull(request.description()));
		company.setIndustry(blankToNull(request.industry()));
		company.setWebsite(blankToNull(request.website()));
		company.setLocation(blankToNull(request.location()));
		company.setContactEmail(blankToNull(request.contactEmail()));
		company.setUpdatedAt(Instant.now());
		try {
			company = mongo.save(company);
		}
		catch (DuplicateKeyException e) {
			// Two first saves at the same moment: the other one won, so update that one.
			return upsert(caller, request);
		}
		if (!created && !company.getName().equals(oldName)) {
			// Jobs keep a copy of the company name for lists; keep it current.
			mongo.updateMulti(Query.query(Criteria.where("companyId").is(company.getId())),
					new Update().set("companyName", company.getName()), Job.class);
		}
		return CompanyResponse.from(company);
	}

	/** The caller's company, or 409 when it has not been created yet. */
	public Company requireOwn(AuthUser caller) {
		Company company = findByOwner(caller.id());
		if (company == null) {
			throw ApiException.conflict("INVALID_STATE", "Create your company profile first.");
		}
		return company;
	}

	public Company findByOwner(String ownerId) {
		return mongo.findOne(Query.query(Criteria.where("ownerId").is(ownerId)), Company.class);
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.strip();
	}
}
