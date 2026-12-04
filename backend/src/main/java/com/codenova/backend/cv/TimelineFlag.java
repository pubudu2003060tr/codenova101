package com.codenova.backend.cv;

/**
 * A point to verify in the work history, found by code from the dates the model extracted. It is never a reason to
 * reject a candidate on its own.
 *
 * @param type EMPLOYMENT_GAP, OVERLAPPING_ROLES or INVALID_DATES
 */
public record TimelineFlag(String type, String message, String from, String to) {
}
