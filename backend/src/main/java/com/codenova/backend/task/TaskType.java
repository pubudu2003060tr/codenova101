package com.codenova.backend.task;

/** Kinds of background work. Each has exactly one {@link TaskHandler}. */
public enum TaskType {
	PING, CV_PROFILE, JOB_REQUIREMENTS, ANALYSIS, ROADMAP, EVALUATION, COMPARISON, EMAIL
}
