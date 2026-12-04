import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Match } from '../core/models';
import { MatchChip } from './chip';
import { IMPORTANCE_LABELS } from './labels';

/** One requirement with its match status, the quote from the CV and the explanation (Figma: Requirement). */
@Component({
  selector: 'app-requirement-card',
  imports: [MatchChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let m = match();
    <div class="head">
      <h4>{{ m.name }}</h4>
      <app-match-chip [status]="m.status" />
    </div>
    <p class="meta">{{ meta() }}</p>
    <div class="evidence">
      @if (m.evidence) {
        <q>{{ m.evidence }}</q>
        <span class="source" [class.unverified]="!m.evidenceVerified">
          {{ m.evidenceVerified ? 'Evidence found in CV' : 'Quote not found in CV' }}
        </span>
      }
      @if (m.explanation) {
        <p>{{ m.explanation }}</p>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 8px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    h4 { margin: 0; font-size: 16px; font-weight: 600; }
    .meta { margin: 0; color: var(--muted); font-size: 12px; font-weight: 600; }
    .evidence { display: flex; flex-direction: column; gap: 4px; padding: 12px; border-radius: 12px; background: var(--canvas); font-size: 13px; }
    .evidence:empty { display: none; }
    q { color: var(--ink); }
    .evidence p { margin: 0; color: var(--gray-700); }
    .source { color: var(--accent); font-size: 11px; font-weight: 600; }
    .source.unverified { color: var(--muted); }
  `,
})
export class RequirementCard {
  readonly match = input.required<Match>();
  readonly meta = computed(() => {
    const m = this.match();
    return [IMPORTANCE_LABELS[m.importance], m.domain].filter(Boolean).join(' · ');
  });
}
