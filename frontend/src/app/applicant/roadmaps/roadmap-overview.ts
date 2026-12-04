import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** The strip above the roadmap map: size of the plan, the learner's progress and the legend of the skill badges. */
@Component({
  selector: 'app-roadmap-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'card', role: 'region', 'aria-label': 'Roadmap overview' },
  template: `
    <div class="stats">
      <div><strong>{{ milestones() }}</strong><span>milestones</span></div>
      <div><strong>{{ skills() }}</strong><span>skills</span></div>
      <div><strong>{{ topics() }}</strong><span>topics</span></div>
      @if (hours()) {
        <div><strong>~{{ hours() }} h</strong><span>study time</span></div>
      }
    </div>
    <div class="progress">
      <div class="progress-text">
        <span>Your progress</span>
        <strong>{{ done() }} of {{ skills() }} skills learned</strong>
      </div>
      <div class="bar" role="progressbar" aria-label="Skills learned" [attr.aria-valuenow]="percent()" aria-valuemin="0" aria-valuemax="100">
        <span [style.width.%]="percent()"></span>
      </div>
    </div>
    <ul class="legend" aria-label="Legend">
      <li><span class="dot dot-core" aria-hidden="true"><span class="icon">priority_high</span></span>Core: closes a gap</li>
      <li><span class="dot dot-optional" aria-hidden="true"></span>Optional extra</li>
      <li><span class="dot dot-done" aria-hidden="true"><span class="icon">check</span></span>Learned</li>
    </ul>
  `,
  styles: `
    :host { display: grid; grid-template-columns: auto minmax(220px, 1fr) auto; gap: 24px; align-items: center; }
    .stats { display: flex; gap: 24px; }
    .stats div { display: flex; flex-direction: column; }
    .stats strong { font-size: 22px; }
    .stats span, .progress-text span { color: var(--muted); font-size: 12px; }
    .progress { display: flex; flex-direction: column; gap: 6px; }
    .progress-text { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; }
    .bar { height: 8px; border-radius: var(--radius-pill); background: var(--canvas); overflow: hidden; }
    .bar span { display: block; height: 100%; background: var(--success-fg); transition: width .3s; }
    .legend { display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 0; list-style: none; font-size: 12px; color: var(--muted); }
    .legend li { display: flex; align-items: center; gap: 6px; }
    .dot { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; }
    .dot .icon { font-size: 13px; color: var(--white); }
    .dot-core { background: var(--accent); }
    .dot-optional { border: 2px solid var(--gray-300); background: var(--white); }
    .dot-done { background: var(--success-fg); }
    @media (max-width: 1000px) { :host { grid-template-columns: 1fr; } }
  `,
})
export class RoadmapOverview {
  readonly milestones = input(0);
  readonly skills = input(0);
  readonly topics = input(0);
  readonly hours = input(0);
  readonly done = input(0);

  readonly percent = computed(() => (this.skills() ? Math.round((this.done() / this.skills()) * 100) : 0));
}
