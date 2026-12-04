package com.codenova.backend.task;

/** Kinds of background work. Each has exactly one {@link TaskHandler}. */
public enum TaskType {
	PING, CV_PROFILE, JOB_REQUIREMENTS, SKILL_RELATIONS, ANALYSIS, ROADMAP, EVALUATION, COMPARISON, EMAIL
}
