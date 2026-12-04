import { RoadmapMilestone, RoadmapSkill } from '../../core/models';

/** The skills of a milestone; older roadmaps only have topic names, shown as core skills without subtopics. */
export function skillsOf(milestone: RoadmapMilestone): RoadmapSkill[] {
  if (milestone.skills?.length) {
    return milestone.skills;
  }
  return milestone.topics.map((name) => ({ name, why: null, kind: 'CORE', subtopics: [], practice: null }));
}
