import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Score, ScoreGroup } from '../core/models';
import { ProgressBar } from './progress-bar';

/** Requirement coverage: the percentage, a bar and how it is calculated (Figma: Coverage). */
@Component({
  selector: 'app-coverage-card',
  imports: [ProgressBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Requirement coverage</h3>
    <p class="value">{{ score().coverage }}%</p>
    <app-progress-bar [value]="score().coverage" style="--bar-height: 10px" />
    <p class="explanation">{{ score().explanation }}</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; }
    h3 { margin: 0; font-size: 15px; }
    .value { margin: 0; font-size: 56px; font-weight: 600; line-height: 1.1; }
    .explanation { margin: 0; color: var(--muted); font-size: 13px; }
  `,
})
export class CoverageCard {
  readonly score = input.required<Score>();
}

interface BreakdownRow {
  label: string;
  count: number;
  total: number;
}

/** Counts per group with small bars (Figma: Breakdown). Groups without items are left out. */
@Component({
  selector: 'app-score-breakdown',
  imports: [ProgressBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Breakdown</h3>
    @for (row of rows(); track row.label) {
      <div class="row">
        <div class="labels">
          <span>{{ row.label }}</span>
          <strong>{{ row.count }} of {{ row.total }}</strong>
        </div>
        <app-progress-bar [value]="(row.count / row.total) * 100" style="--bar-height: 6px" />
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 14px; }
    h3 { margin: 0; font-size: 15px; }
    .row { display: flex; flex-direction: column; gap: 6px; }
    .labels { display: flex; justify-content: space-between; font-size: 13px; }
    .labels span { color: var(--muted); }
    .labels strong { font-weight: 600; }
  `,
})
export class ScoreBreakdown {
  readonly score = input.required<Score>();

  readonly rows = computed<BreakdownRow[]>(() => {
    const { required, preferred } = this.score();
    return [
      ...groupRows('Required', required),
      ...groupRows('Preferred', preferred),
    ];
  });
}

function groupRows(name: string, group: ScoreGroup): BreakdownRow[] {
  if (!group.total) {
    return [];
  }
  return [
    { label: `${name} matched`, count: group.matched, total: group.total },
    { label: `${name} partial`, count: group.partial, total: group.total },
  ].filter((row, index) => index === 0 || row.count > 0);
}
