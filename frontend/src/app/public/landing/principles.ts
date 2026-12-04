import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Why the results can be trusted: how the AI is used (from the project's AI rules). */
@Component({
  selector: 'app-principles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <span class="eyebrow">AI you can check</span>
      <h2 id="principles-title">Every score comes with its evidence</h2>
    </header>
    <ul>
      @for (p of principles; track p.title) {
        <li>
          <span class="icon" aria-hidden="true">{{ p.icon }}</span>
          <h3>{{ p.title }}</h3>
          <p>{{ p.text }}</p>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 28px; }
    header { text-align: center; }
    .eyebrow { color: var(--accent); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
    h2 { margin: 8px 0 0; font-size: clamp(28px, 3vw, 36px); letter-spacing: -0.01em; }
    ul { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
    li { display: flex; flex-direction: column; gap: 8px; padding: 24px; border-radius: var(--radius-card); background: var(--white); }
    .icon { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; border-radius: 14px; background: var(--accent-soft); color: var(--accent); font-size: 22px; }
    h3 { margin: 6px 0 0; font-size: 16px; }
    p { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.5; }
    @media (max-width: 1000px) { ul { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 560px) { ul { grid-template-columns: 1fr; } }
  `,
})
export class Principles {
  readonly principles = [
    { icon: 'format_quote', title: 'Evidence from the CV', text: 'Each match quotes the CV. A quote that cannot be found is marked unverifiable, never counted.' },
    { icon: 'calculate', title: 'Scores by code', text: 'The AI reads and classifies; the coverage score and ranking are calculated by transparent rules.' },
    { icon: 'shield', title: 'Protected from tricks', text: 'Hidden instructions in a CV are removed and flagged, so they cannot change a result.' },
    { icon: 'balance', title: 'Advisory only', text: 'Results support people. The hiring decision always stays with the recruiter.' },
  ];
}
