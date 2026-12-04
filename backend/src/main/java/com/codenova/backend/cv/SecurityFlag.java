package com.codenova.backend.cv;

/** Text removed from a document before it reached the AI model. */
public record SecurityFlag(String type, String excerpt, String action) {
}
