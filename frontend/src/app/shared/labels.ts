import { ApplicationStatus, EmploymentType, Importance, MatchStatus, TaskStatus } from '../core/models';

/** Display labels for API enums. Colour is never shown without one of these labels. */
export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  MATCHED: 'Matched',
  PARTIALLY_MATCHED: 'Partial',
  NOT_DEMONSTRATED: 'Not demonstrated',
  UNVERIFIABLE: 'Unverifiable',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: 'Waiting',
  PROCESSING: 'Processing',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
};

export const IMPORTANCE_LABELS: Record<Importance, string> = {
  REQUIRED: 'Required',
  PREFERRED: 'Preferred',
};

/** "Weeks 1-3" or "Week 4". */
export function weekRange(start: number | null, end: number | null): string {
  if (start == null) {
    return '';
  }
  return end == null || end === start ? `Week ${start}` : `Weeks ${start}–${end}`;
}

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  SHORTLISTED: 'Shortlisted',
  REJECTED: 'Not selected',
  ACCEPTED: 'Accepted',
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
};
