import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RoadmapProject } from '../../core/models';

/** A portfolio project that closes gaps, with deliverables and a resume bullet (Figma: Portfolio project). */
@Component({
  selector: 'app-project-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = project();
    <span class="eyebrow">Portfolio project</span>
    <h3>{{ p.title || 'Project' }}</h3>
    @if (closes()) {
      <p class="muted closes">Closes: {{ closes() }}</p>
    }
    @if (p.description) {
      <p class="description">{{ p.description }}</p>
    }
    @if (p.deliverables.length) {
      <ul>
        @for (item of p.deliverables; track $index) {
          <li>{{ item }}</li>
        }
      </ul>
    }
    @if (p.resumeBullet) {
      <div class="bullet">
        <span>Resume bullet to add after finishing</span>
        <p>{{ p.resumeBullet }}</p>
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .eyebrow { color: var(--accent); font-size: 12px; font-weight: 600; }
    h3 { margin: 0; font-size: 18px; }
    p { margin: 0; }
    .closes { font-size: 13px; }
    .description { font-size: 14px; }
    ul { margin: 0; padding-left: 18px; font-size: 14px; }
    .bullet { display: flex; flex-direction: column; gap: 4px; padding: 12px; border-radius: 12px; background: var(--accent-soft); }
    .bullet span { color: var(--accent); font-size: 12px; font-weight: 600; }
    .bullet p { font-size: 13px; }
  `,
})
export class ProjectCard {
  readonly project = input.required<RoadmapProject>();
  /** Requirement names by id, to show which gaps the project closes. */
  readonly requirementNames = input<Record<string, string>>({});

  readonly closes = computed(() =>
    this.project()
      .closesRequirementIds.map((id) => this.requirementNames()[id])
      .filter(Boolean)
      .join(', '),
  );
}
