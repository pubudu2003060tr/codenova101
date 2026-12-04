import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Three steps for job seekers, next to a preview of a gap analysis built from the real chip styles. */
@Component({
  selector: 'app-how-it-works',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="text">
      <span class="eyebrow">For job seekers</span>
      <h2 id="seekers-title">Know where you stand before you apply</h2>
      <ol>
        @for (step of steps; track step.title; let i = $index) {
          <li>
            <span class="num" aria-hidden="true">{{ i + 1 }}</span>
            <div>
              <h3>{{ step.title }}</h3>
              <p>{{ step.text }}</p>
            </div>
          </li>
        }
      </ol>
      <a class="btn btn-primary" routerLink="/applicant/register">Start with your CV</a>
    </div>

    <figure class="preview" aria-label="Example of a gap analysis">
      <div class="preview-head">
        <div>
          <small>Backend Engineer · example</small>
          <strong>You cover 67% of this job</strong>
        </div>
        <span class="hex">67%</span>
      </div>
      <div class="bar"><span style="width: 67%"></span></div>
      <ul class="rows">
        <li><span>Java</span><em class="chip solid">Matched</em></li>
        <li><span>Spring Boot</span><em class="chip solid">Matched</em></li>
        <li><span>MongoDB</span><em class="chip soft">Partial</em></li>
        <li><span>Automated testing</span><em class="chip muted">Not demonstrated</em></li>
      </ul>
      <div class="plan">
        <span class="icon" aria-hidden="true">map</span>
        <div><strong>12-week roadmap</strong><small>Weeks 1–4: automated testing · Weeks 5–7: MongoDB</small></div>
      </div>
      <figcaption class="visually-hidden">An example showing matched, partial and missing skills with a learning plan.</figcaption>
    </figure>
  `,
  styles: `
    :host { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; align-items: center; }
    .eyebrow { color: var(--accent); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
    h2 { margin: 8px 0 24px; font-size: clamp(28px, 3vw, 36px); line-height: 1.15; letter-spacing: -0.01em; }
    ol { margin: 0 0 28px; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 20px; }
    li { display: flex; gap: 16px; }
    .num { display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; flex-shrink: 0; border-radius: 50%; background: var(--accent-soft); color: var(--accent); font-weight: 700; }
    h3 { margin: 0 0 4px; font-size: 17px; }
    li p { margin: 0; color: var(--muted); font-size: 15px; line-height: 1.5; }
    .preview { display: flex; flex-direction: column; gap: 14px; margin: 0; padding: 24px; border-radius: var(--radius-lg); background: var(--white); box-shadow: 0 24px 60px rgb(74 102 232 / 0.14); transform: rotate(1deg); }
    .preview-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .preview-head small { display: block; color: var(--muted); font-size: 12px; }
    .preview-head strong { font-size: 18px; }
    .hex { display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; background: url('/images/coverage-hexagon.svg') center / 46px no-repeat; color: var(--accent); font-size: 12px; font-weight: 700; }
    .bar { height: 10px; border-radius: 999px; background: var(--canvas); overflow: hidden; }
    .bar span { display: block; height: 100%; border-radius: inherit; background: var(--accent); }
    .rows { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; }
    .rows li { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--line); font-size: 14px; font-weight: 600; }
    .chip { padding: 4px 10px; border-radius: 999px; font-size: 12px; font-style: normal; font-weight: 600; }
    .chip.solid { background: var(--accent); color: var(--white); }
    .chip.soft { background: var(--accent-soft); color: var(--accent); }
    .chip.muted { background: var(--canvas); color: var(--muted); }
    .plan { display: flex; gap: 12px; align-items: center; padding: 12px; border-radius: 14px; background: var(--accent-soft); color: var(--accent); }
    .plan div { display: flex; flex-direction: column; }
    .plan strong { font-size: 14px; }
    .plan small { color: var(--gray-700); font-size: 12px; }
    @media (max-width: 900px) { :host { grid-template-columns: 1fr; gap: 32px; } .preview { transform: none; } }
  `,
})
export class HowItWorks {
  readonly steps = [
    { title: 'Upload your CV', text: 'A text-based PDF or TXT. We read your skills, experience and projects, and show you what we found.' },
    { title: 'Compare it with a job', text: 'Pick an open role or paste any description. See what you have, what is partial and what is missing, with the evidence from your CV.' },
    { title: 'Close the gaps on your schedule', text: 'Choose 4 weeks, 3 months or 6 months and get a week-by-week roadmap with exercises and portfolio projects.' },
  ];
}
