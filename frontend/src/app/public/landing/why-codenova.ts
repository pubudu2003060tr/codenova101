import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Globe } from '../../shared/globe';

const REASONS = [
  { icon: 'fact_check', title: 'Evidence, not guesswork', text: 'Every match quotes your CV, and a quote that is not really there is flagged instead of counted.' },
  { icon: 'route', title: 'A plan, not just a score', text: 'Turn your gaps into a week-by-week roadmap with portfolio projects that fits the time you have.' },
  { icon: 'lock', title: 'Your CV stays yours', text: 'Analysing a job never sends your CV to the company. You decide when to apply.' },
  { icon: 'groups', title: 'Fair for both sides', text: 'Recruiters compare candidates on the same requirements, see points to verify, and make the final call.' },
];

/** "Why codenova": the reasons on the left, an interactive globe on the right. Anchor: #why. */
@Component({
  selector: 'app-why-codenova',
  imports: [RouterLink, Globe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="copy">
      <span class="eyebrow">Why codenova</span>
      <h2 id="why-title">Career growth and hiring, built on evidence</h2>
      <p class="lead">One place for job seekers to see where they stand and for companies to hire with reasons they can check, wherever they are.</p>
      <ul>
        @for (r of reasons; track r.title) {
          <li>
            <span class="icon" aria-hidden="true">{{ r.icon }}</span>
            <div>
              <strong>{{ r.title }}</strong>
              <p>{{ r.text }}</p>
            </div>
          </li>
        }
      </ul>
      <div class="actions">
        <a class="btn btn-primary" routerLink="/applicant/register">Analyse my CV, free</a>
        <a class="btn" routerLink="/recruiter/register">Start hiring</a>
      </div>
    </div>
    <div class="visual">
      <app-globe />
      <div class="glow" aria-hidden="true"></div>
    </div>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px; align-items: center; padding: 48px; border-radius: var(--radius-xl); background: var(--white); overflow: hidden; scroll-margin-top: 24px; }
    .copy { display: flex; flex-direction: column; gap: 16px; }
    .eyebrow { color: var(--accent); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
    h2 { margin: 0; font-size: clamp(28px, 3.2vw, 38px); line-height: 1.15; letter-spacing: -0.01em; }
    .lead { margin: 0; color: var(--gray-700); font-size: 16px; line-height: 1.55; }
    ul { display: flex; flex-direction: column; gap: 16px; margin: 8px 0 0; padding: 0; list-style: none; }
    li { display: flex; gap: 14px; }
    li > .icon { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 40px; height: 40px; border-radius: 12px; background: var(--accent-soft); color: var(--accent); font-size: 22px; }
    li strong { font-size: 15px; }
    li p { margin: 2px 0 0; color: var(--muted); font-size: 14px; line-height: 1.5; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
    .visual { position: relative; display: flex; align-items: center; justify-content: center; min-height: 420px; }
    app-globe { position: relative; z-index: 1; }
    .glow { position: absolute; inset: 15%; border-radius: 50%; background: radial-gradient(circle, rgb(74 102 232 / 0.18), transparent 70%); }
    @media (max-width: 900px) {
      :host { grid-template-columns: 1fr; padding: 28px 22px; }
      .visual { min-height: 0; max-width: 420px; width: 100%; margin: 0 auto; }
    }
  `,
})
export class WhyCodenova {
  readonly reasons = REASONS;
}
