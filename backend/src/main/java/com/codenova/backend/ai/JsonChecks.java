package com.codenova.backend.ai;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import tools.jackson.databind.JsonNode;

/** Collects problems found in a model response. The problems are sent back to the model in a repair request. */
public final class JsonChecks {

	private final List<String> problems = new ArrayList<>();

	public List<String> problems() {
		return problems;
	}

	public void add(String problem) {
		problems.add(problem);
	}

	/** Returns the array (an empty node when missing) and records a problem when it is missing or the wrong size. */
	public JsonNode array(JsonNode parent, String field, String path, int min, int max) {
		JsonNode node = parent.path(field);
		if (!node.isArray()) {
			add(path + " must be an array.");
			return node;
		}
		if (node.size() < min) {
			add(path + " must have at least " + min + " item(s).");
		}
		if (node.size() > max) {
			add(path + " must have at most " + max + " items.");
		}
		return node;
	}

	public void text(JsonNode parent, String field, String path, int maxLength, boolean nullable) {
		JsonNode node = parent.path(field);
		if (nullable && (node.isNull() || node.isMissingNode())) {
			return;
		}
		if (!node.isString() || node.asString().isBlank()) {
			add(path + " must be a non-empty string.");
		}
		else if (node.asString().length() > maxLength) {
			add(path + " must be at most " + maxLength + " characters.");
		}
	}

	public void stringArray(JsonNode parent, String field, String path, int min, int max, int maxLength) {
		JsonNode array = array(parent, field, path, min, max);
		for (int i = 0; i < array.size(); i++) {
			JsonNode item = array.get(i);
			if (!item.isString() || item.asString().isBlank()) {
				add(path + "[" + i + "] must be a non-empty string.");
			}
			else if (item.asString().length() > maxLength) {
				add(path + "[" + i + "] must be at most " + maxLength + " characters.");
			}
		}
	}

	public void oneOf(JsonNode parent, String field, String path, Collection<String> allowed) {
		JsonNode node = parent.path(field);
		if (!node.isString() || !allowed.contains(node.asString())) {
			add(path + " must be one of " + allowed + ".");
		}
	}

	public void integer(JsonNode parent, String field, String path, int min, int max) {
		JsonNode node = parent.path(field);
		if (!node.isIntegralNumber() || node.asInt() < min || node.asInt() > max) {
			add(path + " must be a whole number from " + min + " to " + max + ".");
		}
	}
}
