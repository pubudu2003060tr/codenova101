import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface InsightGroup {
  label: string;
  items: string[];
}

/** Labelled groups of short sentences (Figma: Insights). Empty groups are hidden. */
@Component({
  selector: 'app-insight-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>{{ title() }}</h3>
    @for (group of visibleGroups(); track group.label) {
      <div class="group">
        <span class="label">{{ group.label }}</span>
        <ul>
          @for (item of group.items; track $index) {
            <li>{{ item }}</li>
          }
        </ul>
      </div>
    } @empty {
      <p class="muted">No insights yet.</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; }
    h3 { margin: 0; font-size: 15px; }
    .group { display: flex; flex-direction: column; gap: 2px; }
    .label { color: var(--accent); font-size: 12px; font-weight: 600; }
    ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
    li { font-size: 14px; }
    p { margin: 0; }
  `,
})
export class InsightList {
  readonly title = input('Insights');
  readonly groups = input.required<InsightGroup[]>();
  readonly visibleGroups = computed(() => this.groups().filter((g) => g.items.length > 0));
}
