import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Cv } from '../../core/models';
import { Chip, TaskStatusChip } from '../../shared/chip';

/** File name, one line of status text and a chip (Figma: CV row on "New gap analysis"). */
@Component({
  selector: 'app-cv-summary',
  imports: [DatePipe, Chip, TaskStatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="text">
      <strong>{{ cv().fileName }}</strong>
      <span>
        @switch (cv().status) {
          @case ('COMPLETED') {
            @if (flagged()) {
              Instruction-like text was removed
            } @else {
              Uploaded {{ cv().uploadedAt | date: 'd MMM y' }}
            }
          }
          @case ('FAILED') { {{ cv().error?.message || 'We could not read this CV.' }} }
          @default { Reading your CV… }
        }
      </span>
    </div>
    @if (cv().status === 'COMPLETED' && flagged()) {
      <app-chip variant="outline">Security flag</app-chip>
    } @else {
      <app-task-status-chip [status]="cv().status" />
    }
  `,
  styles: `
    :host { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; }
    .text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    strong { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    span { color: var(--muted); font-size: 12px; }
  `,
})
export class CvSummary {
  readonly cv = input.required<Cv>();
  readonly flagged = computed(() => this.cv().securityFlags.length > 0);
}
