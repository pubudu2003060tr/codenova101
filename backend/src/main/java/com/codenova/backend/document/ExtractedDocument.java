package com.codenova.backend.document;

/**
 * @param text normalised text, already limited in length
 * @param truncated true when the original text was longer than the limit
 * @param contentHash SHA-256 of the file bytes, used to detect duplicate uploads
 */
public record ExtractedDocument(String fileName, String contentType, byte[] bytes, String text, boolean truncated,
		String contentHash) {
}
