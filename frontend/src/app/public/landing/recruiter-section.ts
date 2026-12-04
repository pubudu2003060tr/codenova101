import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** What recruiters get, on a dark band, with a small comparison preview. Anchor: #recruiters. */
@Component({
  selector: 'app-recruiter-section',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="text">
      <span class="eyebrow">For recruiters</span>
      <h2 id="recruiters-title">Shortlist on evidence, not on keywords</h2>
      <p class="lead">Post a role once. Every CV is checked against the same requirements, and you see why.</p>
      <ul class="features">
        @for (f of features; track f.title) {
          <li>
            <span class="icon" aria-hidden="true">{{ f.icon }}</span>
            <div><strong>{{ f.title }}</strong><span>{{ f.text }}</span></div>
          </li>
        }
      </ul>
      <a class="btn btn-light" routerLink="/recruiter/register">Start hiring</a>
    </div>

    <figure class="preview" aria-label="Example of a candidate comparison">
      <table>
        <thead>
          <tr><th scope="col">Requirement</th><th scope="col">1. Nimali · 92%</th><th scope="col">2. Alex · 67%</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Java</th><td><em class="solid">Matched</em></td><td><em class="solid">Matched</em></td></tr>
          <tr><th scope="row">Spring Boot</th><td><em class="solid">Matched</em></td><td><em class="soft">Partial</em></td></tr>
          <tr><th scope="row">MongoDB</th><td><em class="solid">Matched</em></td><td><em class="muted">Not shown</em></td></tr>
          <tr><th scope="row">Docker</th><td><em class="soft">Partial</em></td><td><em class="solid">Matched</em></td></tr>
        </tbody>
      </table>
      <figcaption>
        <small>Most compatible by evidence</small>
        <strong>Nimali Silva</strong>
        <span>Advisory only. The hiring decision stays with you.</span>
      </figcaption>
    </figure>
  `,
  styles: `
    :host { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: center; padding: 56px; border-radius: var(--radius-xl); background: var(--ink); color: var(--white); }
    .eyebrow { color: var(--accent-mid); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
    h2 { margin: 8px 0 12px; font-size: clamp(28px, 3vw, 36px); line-height: 1.15; letter-spacing: -0.01em; color: var(--white); }
    .lead { margin: 0 0 24px; color: #c9cad6; font-size: 16px; }
    .features { margin: 0 0 28px; padding: 0; list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
    .features li { display: flex; gap: 12px; }
    .features .icon { display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: 12px; background: rgb(74 102 232 / 0.25); color: var(--accent-mid); }
    .features div { display: flex; flex-direction: column; gap: 2px; }
    .features strong { font-size: 15px; }
    .features span { color: #a9aab8; font-size: 13px; line-height: 1.45; }
    .btn-light { background: var(--white); border-color: var(--white); color: var(--ink); }
    .btn-light:hover { background: var(--accent-soft); color: var(--ink); }
    .preview { margin: 0; padding: 20px; border-radius: var(--radius-lg); background: var(--white); color: var(--ink); box-shadow: 0 24px 60px rgb(0 0 0 / 0.35); }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 10px 8px 10px 0; border-bottom: 1px solid var(--line); text-align: left; }
    thead th { font-size: 13px; }
    tbody th { font-weight: 600; }
    em { padding: 3px 9px; border-radius: 999px; font-size: 11px; font-style: normal; font-weight: 600; white-space: nowrap; }
    .solid { background: var(--accent); color: var(--white); }
    .soft { background: var(--accent-soft); color: var(--accent); }
    .muted { background: var(--canvas); color: var(--muted); }
    figcaption { display: flex; flex-direction: column; gap: 2px; margin-top: 14px; padding: 14px; border-radius: 14px; background: var(--accent-soft); }
    figcaption small { color: var(--accent); font-size: 12px; font-weight: 600; }
    figcaption strong { font-size: 18px; }
    figcaption span { color: var(--muted); font-size: 12px; }
    @media (max-width: 960px) { :host { grid-template-columns: 1fr; padding: 32px 24px; } .features { grid-template-columns: 1fr; } }
  `,
})
export class RecruiterSection {
  readonly features = [
    { icon: 'upload_file', title: 'Evaluate 10 CVs at once', text: 'Each CV runs on its own; one failure never blocks the rest.' },
    { icon: 'view_column_2', title: 'Compare side by side', text: 'One matrix, the same requirements, a reasoned recommendation.' },
    { icon: 'share', title: 'Skill knowledge graph', text: 'See which skills your shortlist covers and which nobody has.' },
    { icon: 'manage_search', title: 'Ask in plain language', text: '"Who has cloud experience and led a team?"' },
  ];
}
