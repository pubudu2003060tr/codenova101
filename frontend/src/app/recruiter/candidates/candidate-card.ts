import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Evaluation } from '../../core/models';
import { Chip } from '../../shared/chip';
import { ProgressBar } from '../../shared/progress-bar';
import { SOURCE_LABELS, candidateName, isComparable } from '../recruiter-labels';

/**
 * A completed candidate evaluation (Figma: candidate card on "Recruiter / Candidates"): coverage, required items
 * matched, the first strength and point to verify, and timeline flags. Comparable candidates can be selected.
 */
@Component({
  selector: 'app-candidate-card',
  imports: [RouterLink, ProgressBar, Chip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.selected]': 'selected()' },
  template: `
    @let e = evaluation();
    <div class="top">
      <div class="identity">
        <h3>{{ name() }}</h3>
        <span class="source">{{ sourceLabel() }}</span>
      </div>
      @if (comparable()) {
        <label class="select" [attr.title]="selectDisabled() && !selected() ? 'Up to 5 candidates can be compared' : null">
          <input type="checkbox" [checked]="selected()" [disabled]="selectDisabled() && !selected()" (change)="toggle.emit()" />
          <span class="visually-hidden">Select {{ name() }} for comparison</span>
        </label>
      }
    </div>

    @if (e.score; as score) {
      <p class="coverage">{{ score.coverage }}%</p>
      <app-progress-bar [value]="score.coverage" />
      <p class="muted small">{{ score.required.matched }} of {{ score.required.total }} required matched</p>
    }

    @if (e.outdated) {
      <app-chip variant="outline"><span class="icon" aria-hidden="true">history</span>Outdated: the job changed</app-chip>
    }

    @if (e.strengths[0]; as strength) {
      <div class="insight">
        <span class="label">Strength</span>
        <p>{{ strength }}</p>
      </div>
    }
    @if (e.pointsToVerify[0]; as point) {
      <div class="insight">
        <span class="label">Point to verify</span>
        <p>{{ point }}</p>
      </div>
    }
    @for (flag of e.timelineFlags; track $index) {
      <p class="flag">Timeline: {{ flag.message }}</p>
    }
    @if (e.securityFlags.length) {
      <p class="flag flag-security"><span class="icon" aria-hidden="true">shield</span>Instruction-like text was removed from this CV</p>
    }

    <div class="actions">
      <a class="btn" [routerLink]="['/recruiter/jobs', e.jobId, 'candidates', e.id]">View evaluation</a>
      @if (e.outdated) {
        <button type="button" class="btn-primary" (click)="retry.emit()" [disabled]="busy()">Re-evaluate</button>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 20px;
      border: 2px solid transparent;
      border-radius: var(--radius-card);
      background: var(--white);
      min-width: 0;
      transition: border-color 0.15s;
    }
    :host(.selected) { border-color: var(--accent); }
    .top { display: flex; justify-content: space-between; gap: 12px; }
    .identity { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    h3 { margin: 0; font-size: 20px; font-weight: 600; overflow-wrap: anywhere; }
    .source { color: var(--muted); font-size: 12px; font-weight: 600; }
    .select { display: inline-flex; padding: 4px; cursor: pointer; }
    .select input { width: 20px; height: 20px; cursor: inherit; }
    .coverage { margin: 0; font-size: 40px; font-weight: 600; line-height: 1.1; }
    .small { margin: 0; font-size: 13px; }
    .insight { display: flex; flex-direction: column; gap: 2px; }
    .label { color: var(--accent); font-size: 12px; font-weight: 600; }
    .insight p { margin: 0; font-size: 14px; }
    .flag { display: flex; align-items: center; gap: 6px; margin: 0; padding: 10px; border-radius: 10px; background: var(--accent-soft); color: var(--accent); font-size: 12px; font-weight: 600; }
    .flag-security { background: var(--warning-bg); color: var(--warning-fg); }
    .flag .icon { font-size: 16px; }
    app-chip .icon { font-size: 14px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: auto; padding-top: 4px; }
  `,
})
export class CandidateCard {
  readonly evaluation = input.required<Evaluation>();
  readonly selected = input(false);
  /** True when the selection is full; unselected cards cannot be added. */
  readonly selectDisabled = input(false);
  readonly busy = input(false);
  readonly toggle = output<void>();
  readonly retry = output<void>();

  readonly name = computed(() => candidateName(this.evaluation()));
  readonly sourceLabel = computed(() => SOURCE_LABELS[this.evaluation().source]);
  readonly comparable = computed(() => isComparable(this.evaluation()));
}
