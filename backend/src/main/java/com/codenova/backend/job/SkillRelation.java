package com.codenova.backend.job;

/**
 * Two skill requirements of one job that are related (same technology family, one builds on the other, or they are
 * commonly used together). Stored on the job and shown as a RELATED_TO edge in the knowledge graph.
 *
 * @param from requirement id, for example R1
 * @param to another requirement id of the same job
 * @param reason short explanation from the model
 */
public record SkillRelation(String from, String to, String reason) {
}
