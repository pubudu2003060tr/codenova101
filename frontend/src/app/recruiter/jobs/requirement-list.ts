import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Requirement, RequirementCategory } from '../../core/models';

const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  SKILL: 'Skill',
  EXPERIENCE: 'Experience',
  EDUCATION: 'Education',
  CERTIFICATION: 'Certification',
};

/** The requirements extracted from a job, split into required and preferred. */
@Component({
  selector: 'app-requirement-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (group of groups(); track group.label) {
      <div class="group">
        <h4>{{ group.label }} <span class="muted">· {{ group.items.length }}</span></h4>
        <ul>
          @for (r of group.items; track r.id) {
            <li>
              <strong>{{ r.name }}</strong>
              <small>{{ categoryLabels[r.category] }}{{ r.domain ? ' · ' + r.domain : '' }}</small>
            </li>
          }
        </ul>
      </div>
    } @empty {
      <p class="muted">No requirements were found in this job.</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    h4 { margin: 0 0 8px; font-size: 14px; }
    ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
    li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--canvas); }
    strong { font-size: 14px; font-weight: 600; }
    small { color: var(--muted); font-size: 12px; text-align: right; }
    p { margin: 0; }
    @media (max-width: 800px) { :host { grid-template-columns: 1fr; } }
  `,
})
export class RequirementList {
  readonly requirements = input.required<Requirement[]>();
  readonly categoryLabels = CATEGORY_LABELS;

  readonly groups = computed(() =>
    [
      { label: 'Required', items: this.requirements().filter((r) => r.importance === 'REQUIRED') },
      { label: 'Preferred', items: this.requirements().filter((r) => r.importance === 'PREFERRED') },
    ].filter((g) => g.items.length > 0),
  );
}
