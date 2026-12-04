import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Match } from '../core/models';
import { RequirementCard } from './requirement-card';

/** One column of the side-by-side view: a title with a count and its requirement cards. */
@Component({
  selector: 'app-match-column',
  imports: [RequirementCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>{{ title() }} <span class="count">· {{ matches().length }}</span></h3>
    @for (match of matches(); track match.requirementId) {
      <app-requirement-card [match]="match" />
    } @empty {
      <p class="empty">{{ emptyText() }}</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    h3 { margin: 0; font-size: 16px; font-weight: 600; }
    .count { color: var(--ink); }
    .empty { margin: 0; padding: 20px; border: 1px dashed var(--line); border-radius: var(--radius-card); color: var(--muted); font-size: 13px; }
  `,
})
export class MatchColumn {
  readonly title = input.required<string>();
  readonly matches = input.required<Match[]>();
  readonly emptyText = input('Nothing here.');
}
