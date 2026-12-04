package com.codenova.backend.evaluation;

import com.codenova.backend.ai.LlmException;
import com.codenova.backend.auth.AuthUser;
import com.codenova.backend.cv.CandidateProfile;
import com.codenova.backend.cv.Cv;
import com.codenova.backend.evaluation.SearchFilterExtractor.SearchFilters;
import com.codenova.backend.graph.SkillNames;
import com.codenova.backend.job.RecruiterJobService;
import com.codenova.backend.matching.Match;
import com.codenova.backend.matching.Match.MatchStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

/**
 * Natural-language candidate search over a job's completed evaluations. The model turns the question into filters;
 * code runs them over the stored profiles, matches and CV text. When the model fails, the question runs as a plain
 * keyword search, so search always answers.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CandidateSearchService {

	private static final Set<String> STOP_WORDS = Set.of("the", "and", "who", "has", "have", "with", "for", "any",
			"are", "is", "was", "that", "this", "which", "what", "from", "candidate", "candidates", "experience",
			"someone", "anyone", "can", "does", "did", "know", "knows", "worked", "work", "show", "find", "me", "of",
			"in", "on", "a", "an", "or", "to", "at", "least", "years", "year", "all", "every", "please", "like", "as",
			"be", "it", "they", "them", "their", "our", "we", "you", "i", "my");

	private final MongoTemplate mongo;
	private final RecruiterJobService jobs;
	private final SearchFilterExtractor extractor;

	public record SearchRequest(@NotBlank @Size(min = 3, max = 300) String query) {
	}

	/** @param matchedOn why the candidate matched, for example "Skill: AWS" or "Text: Mentored two interns." */
	public record SearchResult(String evaluationId, String name, Integer coverage, List<String> matchedOn) {
	}

	/**
	 * @param filters what the model produced; null when the plain keyword search was used
	 * @param keywordFallback true when the model could not be used
	 */
	public record SearchResponse(String query, SearchFilters filters, boolean keywordFallback,
			List<SearchResult> results) {
	}

	public SearchResponse search(AuthUser caller, String jobId, String query) {
		jobs.findOwn(caller, jobId);
		String question = query.strip();
		SearchFilters filters = null;
		try {
			filters = extractor.extract(question);
		}
		catch (LlmException e) {
			log.warn("Candidate search fell back to keywords: {}", e.getCode());
		}
		boolean fallback = filters == null;
		SearchFilters used = fallback ? new SearchFilters(List.of(), List.of(), fallbackKeywords(question), null) : filters;
		if (used.isEmpty()) {
			// The question holds nothing to search for (for example only instructions); match nobody.
			return new SearchResponse(question, filters, fallback, List.of());
		}

		List<Evaluation> evaluations = mongo.find(Query.query(Criteria.where("jobId").is(jobId)
				.and("status").is("COMPLETED")), Evaluation.class);
		Query cvQuery = Query.query(Criteria.where("_id").in(evaluations.stream().map(Evaluation::getCvId).toList()));
		cvQuery.fields().exclude("file");
		Map<String, Cv> cvs = mongo.find(cvQuery, Cv.class).stream()
				.collect(Collectors.toMap(Cv::getId, Function.identity()));

		List<SearchResult> results = new ArrayList<>();
		Set<String> seenFiles = new HashSet<>();
		for (Evaluation evaluation : applicationsFirst(evaluations)) {
			Cv cv = cvs.get(evaluation.getCvId());
			if (cv == null) {
				continue;
			}
			// The same CV file applied and also uploaded directly is one person: list them once, as the application.
			if (cv.getContentHash() != null && !seenFiles.add(cv.getContentHash())) {
				continue;
			}
			List<String> matchedOn = matchedOn(used, evaluation, cv);
			if (matchedOn != null) {
				results.add(new SearchResult(evaluation.getId(), evaluation.getCandidateName(),
						evaluation.getScore() == null ? null : evaluation.getScore().coverage(), matchedOn));
			}
		}
		results.sort(Comparator.comparingInt((SearchResult r) -> r.matchedOn().size())
				.thenComparing(r -> r.coverage() == null ? -1 : r.coverage()).reversed());
		return new SearchResponse(question, filters, fallback, results);
	}

	/**
	 * The reasons this candidate matches, or null when it does not. A minimum experience is a hard condition. Skills
	 * and phrases each add a reason, and when the question asks for any, at least one must match. Domains are broad,
	 * so they qualify a candidate on their own only when the question asks for nothing more specific.
	 */
	static List<String> matchedOn(SearchFilters filters, Evaluation evaluation, Cv cv) {
		CandidateProfile profile = cv.getProfile();
		List<String> reasons = new ArrayList<>();
		if (filters.minExperienceYears() != null) {
			Double years = profile == null ? null : profile.totalExperienceYears();
			if (years == null || years < filters.minExperienceYears()) {
				return null;
			}
			reasons.add("Experience: about " + formatYears(years) + " years");
		}
		List<CandidateProfile.Skill> skills = profile == null || profile.skills() == null ? List.of() : profile.skills();
		List<Match> shown = evaluation.getMatches() == null ? List.of() : evaluation.getMatches().stream()
				.filter(m -> m.status() == MatchStatus.MATCHED || m.status() == MatchStatus.PARTIALLY_MATCHED).toList();
		String text = cv.getText() == null ? "" : cv.getText();

		int specific = 0;
		for (String skill : filters.skills()) {
			String key = SkillNames.key(skill);
			boolean found = skills.stream().anyMatch(s -> SkillNames.key(s.name()).equals(key)
					|| SkillNames.appearsIn(key, s.name()))
					|| shown.stream().anyMatch(m -> SkillNames.appearsIn(key, m.name()))
					|| SkillNames.appearsIn(key, text);
			if (found) {
				reasons.add("Skill: " + skill);
				specific++;
			}
		}
		for (String keyword : filters.keywords()) {
			String sentence = sentenceWith(text, keyword);
			if (sentence != null) {
				reasons.add("Text: " + sentence);
				specific++;
			}
		}
		int domainsFound = 0;
		for (String domain : filters.domains()) {
			String key = SkillNames.key(domain);
			Set<String> domains = new LinkedHashSet<>();
			skills.forEach(s -> domains.add(SkillNames.key(s.domain())));
			shown.forEach(m -> domains.add(SkillNames.key(m.domain())));
			if (profile != null && profile.domains() != null) {
				profile.domains().forEach(d -> domains.add(SkillNames.key(d)));
			}
			if (domains.stream().anyMatch(d -> !d.isEmpty() && (d.equals(key) || d.contains(key) || key.contains(d)))) {
				reasons.add("Domain: " + domain);
				domainsFound++;
			}
		}

		// Two phrases can point to the same sentence; show it once.
		reasons = new ArrayList<>(new LinkedHashSet<>(reasons));
		if (!filters.skills().isEmpty() || !filters.keywords().isEmpty()) {
			return specific > 0 ? reasons : null;
		}
		if (!filters.domains().isEmpty()) {
			return domainsFound > 0 ? reasons : null;
		}
		return reasons;
	}

	/**
	 * The first CV sentence or line that contains every word of the phrase as a whole word (so "mentored interns"
	 * finds "mentored two interns"), shortened to 120 characters; null when there is none.
	 */
	static String sentenceWith(String text, String phrase) {
		List<String> words = new ArrayList<>();
		for (String word : phrase.toLowerCase(Locale.ROOT).split("[^a-z0-9+#]+")) {
			if (word.length() >= 2 && !STOP_WORDS.contains(word)) {
				words.add(word);
			}
		}
		if (words.isEmpty()) {
			return null;
		}
		for (String sentence : text.split("[\\r\\n]+|(?<=[.!?])\\s+")) {
			String padded = " " + sentence.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9+#]+", " ") + " ";
			if (words.stream().allMatch(w -> padded.contains(" " + w + " "))) {
				String clean = sentence.replaceAll("\\s+", " ").replaceFirst("^[-*\\s]+", "").strip();
				return clean.length() > 120 ? clean.substring(0, 117) + "..." : clean;
			}
		}
		return null;
	}

	/** Meaningful words of the question, used when the model is not available. Each is searched for on its own. */
	static List<String> fallbackKeywords(String question) {
		List<String> words = new ArrayList<>();
		for (String word : question.toLowerCase(Locale.ROOT).split("[^a-z0-9+#]+")) {
			if (word.length() >= 2 && !STOP_WORDS.contains(word) && !words.contains(word) && words.size() < 6) {
				words.add(word);
			}
		}
		return words;
	}

	static List<Evaluation> applicationsFirst(List<Evaluation> evaluations) {
		return evaluations.stream()
				.sorted(Comparator.comparing((Evaluation e) -> e.getSource() == Evaluation.Source.APPLICATION ? 0 : 1))
				.toList();
	}

	private static String formatYears(double years) {
		return years == Math.floor(years) ? String.valueOf((long) years) : String.valueOf(years);
	}
}
