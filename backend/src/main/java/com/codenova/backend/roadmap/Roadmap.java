package com.codenova.backend.roadmap;

import com.codenova.backend.common.TaskError;
import com.codenova.backend.common.TaskStatus;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/** A learning roadmap generated from one gap analysis for one timeframe. */
@Data
@Document("roadmaps")
public class Roadmap {

	public static final String DISCLAIMER = "This roadmap supports your learning. It does not guarantee employment.";

	@Id
	private String id;
	@Indexed
	private String applicantId;
	@Indexed
	private String analysisId;
	private String jobTitle;
	private int weeks;
	private Integer hoursPerWeek;
	private List<String> objectives = new ArrayList<>();
	private List<Milestone> milestones = new ArrayList<>();
	private List<Project> projects = new ArrayList<>();
	private TaskStatus status;
	private TaskError error;
	private Instant createdAt;
	private Instant updatedAt;

	/**
	 * One stage of the roadmap. {@code topics} holds the skill names, so roadmaps made before {@code skills} existed
	 * still show their topics; {@code skills} is null on those.
	 */
	public record Milestone(String title, Integer startWeek, Integer endWeek, List<String> requirementIds,
			List<String> topics, List<String> prerequisites, List<String> exercises, List<String> outcomes,
			String checkpoint, Integer estimatedHours, String summary, List<Skill> skills) {
	}

	/** A skill to learn in a milestone, broken into subtopics, with one practice task. */
	public record Skill(String name, String why, SkillKind kind, List<String> subtopics, String practice) {
	}

	/** CORE skills close the gap; OPTIONAL ones are useful extras or alternatives. */
	public enum SkillKind {
		CORE, OPTIONAL
	}

	/** A portfolio project that closes several gaps at once. */
	public record Project(String title, String description, List<String> closesRequirementIds,
			List<String> deliverables, String resumeBullet) {
	}
}
