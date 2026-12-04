import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatchStatus, TaskStatus } from '../core/models';
import { MATCH_STATUS_LABELS, TASK_STATUS_LABELS } from './labels';

/** Visual variants of the Figma chips: Chip/Matched (solid), Chip/Partial (soft), Chip/NotDemonstrated (muted), Chip/Unverifiable (outline). */
export type ChipVariant = 'solid' | 'soft' | 'muted' | 'outline' | 'danger';

/** A small pill label. Always carries text, never colour alone. */
@Component({
  selector: 'app-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="chip" [class]="'chip chip-' + variant()"><ng-content /></span>`,
  styles: `
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      border: 1px solid transparent;
      border-radius: var(--radius-pill);
      font-size: 12px;
      font-weight: 600;
      line-height: normal;
      white-space: nowrap;
    }
    .chip-solid { background: var(--accent); color: var(--white); }
    .chip-soft { background: var(--accent-soft); color: var(--accent); }
    .chip-muted { background: var(--canvas); color: var(--muted); }
    .chip-outline { background: var(--white); border-color: var(--line); color: var(--muted); }
    .chip-danger { background: var(--danger-bg); color: var(--danger-fg); }
  `,
})
export class Chip {
  readonly variant = input<ChipVariant>('soft');
}

const MATCH_VARIANTS: Record<MatchStatus, ChipVariant> = {
  MATCHED: 'solid',
  PARTIALLY_MATCHED: 'soft',
  NOT_DEMONSTRATED: 'muted',
  UNVERIFIABLE: 'outline',
};

/** Label and colour for a requirement match status. */
@Component({
  selector: 'app-match-chip',
  imports: [Chip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-chip [variant]="variant()">{{ label() }}</app-chip>`,
})
export class MatchChip {
  readonly status = input.required<MatchStatus>();
  readonly label = computed(() => MATCH_STATUS_LABELS[this.status()]);
  readonly variant = computed(() => MATCH_VARIANTS[this.status()]);
}

const TASK_VARIANTS: Record<TaskStatus, ChipVariant> = {
  PENDING: 'muted',
  PROCESSING: 'soft',
  COMPLETED: 'solid',
  FAILED: 'danger',
};

/** Label and colour for the status of background work. */
@Component({
  selector: 'app-task-status-chip',
  imports: [Chip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-chip [variant]="variant()">{{ label() }}</app-chip>`,
})
export class TaskStatusChip {
  readonly status = input.required<TaskStatus>();
  readonly label = computed(() => TASK_STATUS_LABELS[this.status()]);
  readonly variant = computed(() => TASK_VARIANTS[this.status()]);
}
