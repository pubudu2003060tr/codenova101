package com.codenova.backend.graph;

import java.util.Locale;
import java.util.Map;

/** Turns skill names into one key per skill, so "Spring-Boot", "springboot" and "Spring Boot" become one node. */
public final class SkillNames {

	private static final Map<String, String> ALIASES = Map.ofEntries(
			Map.entry("springboot", "spring boot"), Map.entry("js", "javascript"), Map.entry("ts", "typescript"),
			Map.entry("node", "node.js"), Map.entry("nodejs", "node.js"), Map.entry("postgres", "postgresql"),
			Map.entry("k8s", "kubernetes"), Map.entry("golang", "go"), Map.entry("reactjs", "react"),
			Map.entry("react.js", "react"), Map.entry("angularjs", "angular"), Map.entry("amazon web services", "aws"),
			Map.entry("rest api", "rest apis"), Map.entry("restful apis", "rest apis"), Map.entry("restful api", "rest apis"),
			Map.entry("ci cd", "ci/cd"), Map.entry("mongo", "mongodb"), Map.entry("ml", "machine learning"));

	private SkillNames() {
	}

	public static String key(String name) {
		if (name == null) {
			return "";
		}
		String key = name.toLowerCase(Locale.ROOT).replace('-', ' ').replace('_', ' ')
				.replaceAll("[^a-z0-9+#./ ]", " ").replaceAll("\\s+", " ").strip();
		key = key.replaceAll("[./]+$", "");
		return ALIASES.getOrDefault(key, key);
	}

	/** True when the skill appears as a whole word or phrase in the text, for example "mysql" in "SQL (MySQL)". */
	public static boolean appearsIn(String skillKey, String text) {
		if (skillKey.isEmpty()) {
			return false;
		}
		String padded = " " + key(text) + " ";
		return padded.contains(" " + skillKey + " ");
	}
}
