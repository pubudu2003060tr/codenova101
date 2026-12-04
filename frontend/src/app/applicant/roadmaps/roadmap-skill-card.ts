import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RoadmapSkill } from '../../core/models';

/** One skill on the roadmap map: its name, a core/optional/learned badge and its subtopics as small boxes. */
@Component({
  selector: 'app-roadmap-skill-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = skill();
    <button type="button" class="skill" [class.optional]="s.kind === 'OPTIONAL'" [class.done]="done()" (click)="opened.emit()">
      <span class="badge" [attr.aria-label]="badgeLabel()" role="img">
        @if (done()) {
          <span class="icon" aria-hidden="true">check</span>
        } @else if (s.kind === 'CORE') {
          <span class="icon" aria-hidden="true">priority_high</span>
        }
      </span>
      <strong>{{ s.name }}</strong>
      @if (s.subtopics.length) {
        <span class="subtopics">
          @for (topic of s.subtopics; track $index) {
            <span class="subtopic">{{ topic }}</span>
          }
        </span>
      }
    </button>
  `,
  styles: `
    :host { position: relative; display: block; width: min(100%, 330px); }
    .skill {
      position: relative; display: flex; flex-direction: column; align-items: stretch; gap: 8px; width: 100%; padding: 10px 12px;
      border: 1.5px solid var(--ink); border-radius: 10px; background: var(--white); color: var(--ink);
      text-align: left; white-space: normal; cursor: pointer; box-shadow: 2px 2px 0 var(--ink);
    }
    .skill:hover { box-shadow: 3px 3px 0 var(--accent); border-color: var(--accent); }
    .skill.optional { border-style: dashed; border-color: var(--gray-300); box-shadow: none; }
    .skill.done { border-color: var(--success-border); background: var(--success-bg); box-shadow: none; }
    strong { padding-right: 22px; font-size: 14px; }
    .badge {
      position: absolute; top: -8px; right: -8px; display: grid; place-items: center; width: 18px; height: 18px;
      border-radius: 50%; background: var(--accent);
    }
    .badge .icon { font-size: 13px; color: var(--white); }
    .optional .badge { border: 2px solid var(--gray-300); background: var(--white); }
    .done .badge { border: none; background: var(--success-fg); }
    .subtopics { display: flex; flex-wrap: wrap; gap: 4px; }
    .subtopic { padding: 3px 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--canvas); font-size: 11px; line-height: 1.3; }
    .done .subtopic { background: var(--white); }
  `,
})
export class RoadmapSkillCard {
  readonly skill = input.required<RoadmapSkill>();
  readonly done = input(false);
  readonly opened = output<void>();

  readonly badgeLabel = computed(() => {
    if (this.done()) {
      return 'Learned';
    }
    return this.skill().kind === 'CORE' ? 'Core skill' : 'Optional skill';
  });
}
