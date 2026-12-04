package com.codenova.backend.common;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Small text helpers shared by the AI pipeline. */
public final class Texts {

	private Texts() {
	}

	/** Trims and limits a value; blank becomes null. */
	public static String clean(String value, int maxLength) {
		if (value == null) {
			return null;
		}
		String text = value.strip();
		if (text.isEmpty()) {
			return null;
		}
		return text.length() > maxLength ? text.substring(0, maxLength).strip() : text;
	}

	/** Cleans every item, drops blanks and case-insensitive duplicates, and keeps at most maxItems. */
	public static List<String> cleanList(List<String> values, int maxItems, int maxLength) {
		List<String> result = new ArrayList<>();
		Set<String> seen = new LinkedHashSet<>();
		if (values == null) {
			return result;
		}
		for (String value : values) {
			String text = clean(value, maxLength);
			if (text != null && seen.add(normalise(text)) && result.size() < maxItems) {
				result.add(text);
			}
		}
		return result;
	}

	/** Lower-case letters and digits separated by single spaces. Used to compare text loosely. */
	public static String normalise(String value) {
		if (value == null) {
			return "";
		}
		String text = Normalizer.normalize(value, Normalizer.Form.NFKD).replaceAll("\\p{M}", "");
		return text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9+#]+", " ").strip();
	}

	public static String sha256(String value) {
		try {
			byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(digest);
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}
}
