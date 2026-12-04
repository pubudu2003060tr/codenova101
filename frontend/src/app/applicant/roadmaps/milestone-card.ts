import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RoadmapMilestone } from '../../core/models';
import { Chip } from '../../shared/chip';
import { weekRange } from '../../shared/labels';
import { ProgressBar } from '../../shared/progress-bar';

/** One milestone on the roadmap timeline (Figma: Milestone with Week track). */
@Component({
  selector: 'app-milestone-card',
  imports: [Chip, ProgressBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let m = milestone();
    <div class="head">
      <h3>{{ m.title }}</h3>
      <div class="chips">
        @if (m.estimatedHours) {
          <app-chip>About {{ m.estimatedHours }} h</app-chip>
        }
        <app-chip>{{ weeks() }}</app-chip>
      </div>
    </div>
    <app-progress-bar [offset]="track().offset" [value]="track().width" />
    @if (m.topics.length) {
      <p class="topics">{{ m.topics.join(' · ') }}</p>
    }

    @if (expanded()) {
      <div class="details">
        @if (m.prerequisites.length) {
          <div><h4>Before you start</h4><ul>@for (item of m.prerequisites; track $index) { <li>{{ item }}</li> }</ul></div>
        }
        @if (m.exercises.length) {
          <div><h4>Exercises</h4><ul>@for (item of m.exercises; track $index) { <li>{{ item }}</li> }</ul></div>
        }
        @if (m.outcomes.length) {
          <div><h4>You will be able to</h4><ul>@for (item of m.outcomes; track $index) { <li>{{ item }}</li> }</ul></div>
        }
      </div>
    }

    @if (m.checkpoint) {
      <div class="checkpoint">
        <span>Checkpoint</span>
        <p>{{ m.checkpoint }}</p>
      </div>
    }

    @if (hasDetails()) {
      <button type="button" class="btn-ghost toggle" (click)="expanded.set(!expanded())" [attr.aria-expanded]="expanded()">
        {{ expanded() ? 'Hide exercises and outcomes' : 'Show exercises and outcomes' }}
        <span class="icon" aria-hidden="true">{{ expanded() ? 'expand_less' : 'expand_more' }}</span>
      </button>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .chips { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
    h3 { margin: 0; font-size: 18px; }
    .topics { margin: 0; color: var(--muted); font-size: 14px; }
    .details { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
    h4 { margin: 0 0 4px; color: var(--muted); font-size: 12px; font-weight: 700; }
    ul { margin: 0; padding-left: 18px; font-size: 13px; }
    .checkpoint { display: flex; flex-direction: column; gap: 2px; padding: 12px; border-radius: 12px; background: var(--canvas); }
    .checkpoint span { color: var(--accent); font-size: 12px; font-weight: 600; }
    .checkpoint p { margin: 0; font-size: 14px; }
    .toggle { align-self: flex-start; min-height: 32px; padding: 0 10px; margin-left: -10px; color: var(--muted); font-size: 13px; }
  `,
})
export class MilestoneCard {
  readonly milestone = input.required<RoadmapMilestone>();
  /** Total weeks of the roadmap, for the week track. */
  readonly totalWeeks = input.required<number>();

  readonly expanded = signal(false);

  readonly weeks = computed(() => weekRange(this.milestone().startWeek, this.milestone().endWeek));
  readonly track = computed(() => {
    const total = Math.max(this.totalWeeks(), 1);
    const start = this.milestone().startWeek ?? 1;
    const end = this.milestone().endWeek ?? start;
    return { offset: ((start - 1) / total) * 100, width: ((end - start + 1) / total) * 100 };
  });
  readonly hasDetails = computed(() => {
    const m = this.milestone();
    return m.prerequisites.length + m.exercises.length + m.outcomes.length > 0;
  });
}
