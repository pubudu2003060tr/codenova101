import { EmploymentType, Evaluation, JobStatus } from '../core/models';
import { ChipVariant } from '../shared/chip';

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  CLOSED: 'Closed',
};

export const JOB_STATUS_VARIANTS: Record<JobStatus, ChipVariant> = {
  DRAFT: 'muted',
  PUBLISHED: 'solid',
  CLOSED: 'outline',
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
};

export const SOURCE_LABELS: Record<Evaluation['source'], string> = {
  APPLICATION: 'Application',
  DIRECT_UPLOAD: 'Direct upload',
};

/** The name to show for a candidate: the name from the CV, else the file name. */
export function candidateName(evaluation: Pick<Evaluation, 'candidateName' | 'fileName'>): string {
  return evaluation.candidateName || evaluation.fileName;
}

/** Can be selected for a comparison or the graph: completed and evaluated against the current requirements. */
export function isComparable(evaluation: Evaluation): boolean {
  return evaluation.status === 'COMPLETED' && !evaluation.outdated && !!evaluation.score;
}

/** Points to verify shown together: the model's points and the timeline flags (docs/api.md). */
export function pointsToVerify(evaluation: Evaluation): string[] {
  return [...evaluation.pointsToVerify, ...evaluation.timelineFlags.map((flag) => `Timeline: ${flag.message}`)];
}
