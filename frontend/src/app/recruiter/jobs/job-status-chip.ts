import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { JobStatus } from '../../core/models';
import { Chip } from '../../shared/chip';
import { JOB_STATUS_LABELS, JOB_STATUS_VARIANTS } from '../recruiter-labels';

/** Draft, Published or Closed. */
@Component({
  selector: 'app-job-status-chip',
  imports: [Chip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-chip [variant]="variant()">{{ label() }}</app-chip>`,
})
export class JobStatusChip {
  readonly status = input.required<JobStatus>();
  readonly label = computed(() => JOB_STATUS_LABELS[this.status()]);
  readonly variant = computed(() => JOB_STATUS_VARIANTS[this.status()]);
}
