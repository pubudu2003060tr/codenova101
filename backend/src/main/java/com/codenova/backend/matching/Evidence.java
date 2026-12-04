package com.codenova.backend.matching;

import com.codenova.backend.common.Texts;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Checks model output against the source document, so the model cannot invent skills or evidence. Comparison is
 * loose: case, punctuation and spacing are ignored, and a quote counts as found when nearly all its words appear.
 */
public final class Evidence {

	private static final double MIN_WORD_COVERAGE = 0.85;
	private static final int MIN_WORDS_FOR_COVERAGE = 4;

	private final String normalised;
	private final Set<String> words;

	private Evidence(String sourceText) {
		this.normalised = " " + Texts.normalise(sourceText) + " ";
		this.words = new HashSet<>(Arrays.asList(normalised.strip().split(" ")));
	}

	public static Evidence of(String sourceText) {
		return new Evidence(sourceText);
	}

	/** True when the quote appears in the source, allowing small differences. */
	public boolean supports(String quote) {
		String q = Texts.normalise(quote);
		if (q.length() < 3) {
			return false;
		}
		if (normalised.contains(" " + q + " ")) {
			return true;
		}
		List<String> quoteWords = Arrays.stream(q.split(" ")).filter(w -> w.length() >= 3).toList();
		if (quoteWords.size() < MIN_WORDS_FOR_COVERAGE) {
			return false;
		}
		long found = quoteWords.stream().filter(words::contains).count();
		return (double) found / quoteWords.size() >= MIN_WORD_COVERAGE;
	}

	/** True when the term appears in the source as whole words. */
	public boolean mentions(String term) {
		String t = Texts.normalise(term);
		return !t.isEmpty() && normalised.contains(" " + t + " ");
	}
}
