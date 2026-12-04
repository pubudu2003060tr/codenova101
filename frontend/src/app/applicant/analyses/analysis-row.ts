import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Analysis } from '../../core/models';
import { TaskStatusChip } from '../../shared/chip';
import { CoverageBadge } from '../../shared/coverage-badge';
import { ListRow } from '../../shared/list-row';
import { analysisTitle } from './analysis-labels';

/** An analysis in a list (Figma: "Recent analyses" row). Extra actions can be projected at the end. */
@Component({
  selector: 'app-analysis-row',
  imports: [DatePipe, ListRow, TaskStatusChip, CoverageBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let a = analysis();
    <app-list-row
      icon="description"
      [title]="title()"
      [subtitle]="'Analysed ' + (a.createdAt | date: 'd MMM y') + ' · ' + (a.cv.fileName || 'deleted CV')"
      [link]="['/applicant/analyses', a.id]"
    >
      @if (a.status === 'COMPLETED' && a.score) {
        <span class="label">Coverage</span>
        <app-coverage-badge [coverage]="a.score.coverage" [explanation]="a.score.explanation" />
      } @else {
        <app-task-status-chip [status]="a.status" />
      }
      <ng-content />
    </app-list-row>
  `,
  styles: `
    :host { display: block; }
    .label { font-size: 14px; font-weight: 600; }
  `,
})
export class AnalysisRow {
  readonly analysis = input.required<Analysis>();
  readonly title = computed(() => analysisTitle(this.analysis()));
}
