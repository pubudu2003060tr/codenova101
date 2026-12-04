import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ApplicationStatus } from '../core/models';
import { Chip, ChipVariant } from './chip';
import { APPLICATION_STATUS_LABELS } from './labels';

const VARIANTS: Record<ApplicationStatus, ChipVariant> = {
  SUBMITTED: 'muted',
  UNDER_REVIEW: 'soft',
  SHORTLISTED: 'solid',
  ACCEPTED: 'solid',
  REJECTED: 'outline',
};

/** Submitted, Under review, Shortlisted, Not selected or Accepted. */
@Component({
  selector: 'app-application-status-chip',
  imports: [Chip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-chip [variant]="variant()">{{ label() }}</app-chip>`,
})
export class ApplicationStatusChip {
  readonly status = input.required<ApplicationStatus>();
  readonly label = computed(() => APPLICATION_STATUS_LABELS[this.status()]);
  readonly variant = computed(() => VARIANTS[this.status()]);
}
