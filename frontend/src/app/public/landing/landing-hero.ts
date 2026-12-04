import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

/** Landing hero (Figma: Hero on "Public / Home"): headline, job search and the two ways in. */
@Component({
  selector: 'app-landing-hero',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero" aria-labelledby="hero-title">
      <img class="art" src="images/banner-illustration.svg" alt="" width="1120" height="232" />
      <div class="copy">
        <span class="eyebrow"><span class="dot"></span>AI career and hiring platform</span>
        <h1 id="hero-title">Find the job.<br />See your gaps.</h1>
        <p>Check your CV against any open role, see exactly what you have and what is missing, and get a learning plan that fits your time.</p>
        <div class="ctas">
          @if (dashboardUrl(); as url) {
            <a class="btn btn-light" [routerLink]="url">Go to my dashboard <span class="icon" aria-hidden="true">arrow_forward</span></a>
          } @else {
            <a class="btn btn-light" routerLink="/applicant/register">Analyse my CV, free</a>
            <a class="btn btn-outline-light" routerLink="/recruiter/register">I am hiring</a>
          }
        </div>
      </div>
    </section>

    <form class="search" role="search" (ngSubmit)="search()">
      <span class="icon" aria-hidden="true">search</span>
      <label class="visually-hidden" for="hero-q">Search jobs</label>
      <input id="hero-q" type="search" name="q" [(ngModel)]="query" placeholder="Search job title or skill" autocomplete="off" />
      <button type="submit" class="btn-primary">Search jobs</button>
    </form>
    <div class="suggestions" aria-label="Popular searches">
      <span class="muted">Popular:</span>
      @for (term of suggestions; track term) {
        <a [routerLink]="'/jobs'" [queryParams]="{ q: term }">{{ term }}</a>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 14px; }
    .hero {
      position: relative;
      width: 100%;
      min-height: 340px;
      display: flex;
      align-items: center;
      overflow: hidden;
      border-radius: var(--radius-xl);
      background: radial-gradient(120% 140% at 0% 0%, #5b75f0 0%, var(--accent) 45%, #3c55d4 100%);
      color: var(--white);
    }
    /* The illustration is a wide banner; crop it to the people on the right so the text stays clear. */
    .art {
      position: absolute; right: 0; bottom: 0; width: 66%; height: auto; pointer-events: none;
      -webkit-mask-image: linear-gradient(to right, transparent, #000 22%);
      mask-image: linear-gradient(to right, transparent, #000 22%);
    }
    .copy { position: relative; display: flex; flex-direction: column; gap: 16px; max-width: 520px; padding: 48px 56px 72px; }
    .eyebrow { display: inline-flex; align-items: center; gap: 8px; width: fit-content; padding: 6px 12px; border-radius: var(--radius-pill); background: rgb(255 255 255 / 0.16); font-size: 13px; font-weight: 600; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #9ef0c0; box-shadow: 0 0 0 3px rgb(158 240 192 / 0.3); }
    h1 { margin: 0; color: var(--white); font-size: clamp(36px, 5vw, 56px); line-height: 1.05; letter-spacing: -0.02em; }
    p { margin: 0; font-size: 17px; line-height: 1.55; opacity: 0.92; }
    .ctas { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 6px; }
    .btn-light { background: var(--white); border-color: var(--white); color: var(--accent); }
    .btn-light:hover { background: #f1f4ff; color: var(--accent); }
    .btn-outline-light { background: transparent; border-color: rgb(255 255 255 / 0.6); color: var(--white); }
    .btn-outline-light:hover { background: rgb(255 255 255 / 0.12); border-color: var(--white); color: var(--white); }
    .search {
      position: relative;
      z-index: 1;
      flex-direction: row;
      align-items: center;
      gap: 8px;
      width: min(720px, calc(100% - 32px));
      margin-top: -42px;
      padding: 8px 8px 8px 20px;
      border-radius: var(--radius-pill);
      background: var(--white);
      box-shadow: 0 16px 40px rgb(14 15 26 / 0.12);
    }
    .search:focus-within { box-shadow: 0 16px 40px rgb(14 15 26 / 0.12), var(--focus-ring); }
    .search > .icon { color: var(--muted); }
    .search input { flex: 1; min-height: 44px; padding: 0 4px; border: 0; background: transparent; box-shadow: none; font-size: 15px; }
    .search input:focus { box-shadow: none; }
    .suggestions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; font-size: 13px; }
    .suggestions a { padding: 4px 12px; border: 1px solid var(--line); border-radius: var(--radius-pill); background: var(--white); color: var(--ink); font-weight: 600; text-decoration: none; }
    .suggestions a:hover { border-color: var(--accent); color: var(--accent); }
    @media (max-width: 900px) {
      .art { width: 100%; opacity: 0.18; }
      .copy { padding: 40px 28px 64px; }
    }
  `,
})
export class LandingHero {
  private readonly router = inject(Router);

  /** Set when the visitor is logged in. */
  readonly dashboardUrl = input<string | null>(null);
  readonly suggestions = ['Java', 'React', 'Data analyst', 'Internship', 'Remote'];
  query = '';

  search(): void {
    void this.router.navigate(['/jobs'], { queryParams: { q: this.query.trim() || null } });
  }
}
