import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A label and a large number (Figma: the summary cards on "Recruiter / Candidates"). */
@Component({
  selector: 'app-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="label">{{ label() }}</span>
    <strong class="value">{{ value() }}</strong>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 4px; padding: 20px; border-radius: var(--radius-card); background: var(--white); min-width: 0; }
    .label { color: var(--muted); font-size: 13px; font-weight: 500; }
    .value { font-size: 34px; font-weight: 600; line-height: 1.2; }
  `,
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
}
