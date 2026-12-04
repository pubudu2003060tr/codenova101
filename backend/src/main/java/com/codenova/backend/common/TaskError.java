package com.codenova.backend.common;

/** User-facing reason for a FAILED task. */
public record TaskError(String code, String message) {
}
