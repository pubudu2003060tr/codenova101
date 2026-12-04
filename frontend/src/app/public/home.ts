import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { PublicService } from '../core/api/public.service';
import { Company, Job } from '../core/models';
import { JobCard } from '../jobs/job-card';
import { LandingHero } from './landing/landing-hero';
import { Partners } from './landing/partners';
import { Principles } from './landing/principles';
import { WhyCodenova } from './landing/why-codenova';

const RECENT_JOBS = 6;
/** Partners shown in the marquee. */
const PARTNERS_SHOWN = 16;

/**
 * The landing page for visitors (Figma: "Public / Home", extended). Logged-in users go to their dashboard instead
 * (guestGuard). Recent jobs and partner companies come from the public API; every section still reads well when
 * nothing is published yet.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, LandingHero, Partners, WhyCodenova, Principles, JobCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-landing-hero />

    <app-partners class="partners" [companies]="companies() ?? []" aria-labelledby="partners-title" />

    <section class="block" aria-labelledby="jobs-title">
      <div class="section-head">
        <div>
          <span class="eyebrow">Open roles</span>
          <h2 id="jobs-title">Recent jobs</h2>
        </div>
        @if (jobs()?.items?.length) {
          <a class="btn" routerLink="/jobs">View all jobs <span class="icon" aria-hidden="true">arrow_forward</span></a>
        }
      </div>
      @if (jobs(); as result) {
        @if (result.items.length) {
          <div class="grid">
            @for (job of result.items; track job.id) {
              <app-job-card [job]="job" [link]="['/jobs', job.id]" />
            }
          </div>
        } @else {
          <div class="no-jobs">
            <div class="no-jobs-art" aria-hidden="true">
              <span class="icon">work_history</span>
            </div>
            <div class="no-jobs-text">
              <h3>{{ result.failed ? 'Jobs could not be loaded right now' : 'New roles are on their way' }}</h3>
              <p>{{ result.failed ? 'Please try again in a moment.' : 'Companies are setting up their first openings. You do not have to wait: paste any job description you found elsewhere and see how ready you are.' }}</p>
              <div class="no-jobs-actions">
                <a class="btn btn-primary" routerLink="/applicant/register">Check my CV against a job</a>
                <a class="btn" routerLink="/recruiter/register">Post the first job</a>
              </div>
            </div>
          </div>
        }
      } @else {
        <div class="grid" aria-hidden="true">
          @for (i of [1, 2, 3]; track i) { <div class="skeleton"></div> }
        </div>
      }
    </section>

    <app-why-codenova id="why" aria-labelledby="why-title" />

    <app-principles class="block" aria-labelledby="principles-title" />

    <section class="cta" aria-labelledby="cta-title">
      <h2 id="cta-title">Your next role starts with knowing your gaps</h2>
      <p>Free for job seekers. Set up a company in minutes.</p>
      <div class="cta-actions">
        <a class="btn btn-light" routerLink="/applicant/register">Create a free account</a>
        <a class="btn btn-outline-light" routerLink="/applicant/login">Log in</a>
      </div>
    </section>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 72px; }
    .eyebrow { color: var(--accent); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
    .block { display: flex; flex-direction: column; gap: 20px; }
    .partners { margin-top: -24px; }
    .section-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
    .section-head h2 { margin: 6px 0 0; font-size: clamp(26px, 3vw, 32px); letter-spacing: -0.01em; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    .no-jobs { display: flex; gap: 32px; align-items: center; padding: 36px; border: 1px dashed var(--accent-mid); border-radius: var(--radius-lg); background: linear-gradient(135deg, var(--white) 0%, var(--accent-soft) 100%); }
    .no-jobs-art { display: flex; align-items: center; justify-content: center; width: 120px; height: 120px; flex-shrink: 0; border-radius: 36px; background: var(--white); box-shadow: 0 12px 30px rgb(74 102 232 / 0.15); }
    .no-jobs-art .icon { color: var(--accent); font-size: 56px; }
    .no-jobs-text h3 { margin: 0 0 8px; font-size: 22px; }
    .no-jobs-text p { margin: 0 0 18px; max-width: 620px; color: var(--gray-700); font-size: 15px; line-height: 1.55; }
    .no-jobs-actions { display: flex; flex-wrap: wrap; gap: 10px; }
    .skeleton { height: 190px; border-radius: var(--radius-card); background: var(--white); opacity: 0.7; }
    .cta { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 56px 24px; border-radius: var(--radius-xl); background: var(--accent); color: var(--white); text-align: center; }
    .cta h2 { margin: 0; max-width: 680px; font-size: clamp(26px, 3vw, 36px); color: var(--white); letter-spacing: -0.01em; }
    .cta p { margin: 0; opacity: 0.9; }
    .cta-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 8px; }
    .btn-light { background: var(--white); border-color: var(--white); color: var(--accent); }
    .btn-light:hover { background: #f1f4ff; color: var(--accent); }
    .btn-outline-light { background: transparent; border-color: rgb(255 255 255 / 0.6); color: var(--white); }
    .btn-outline-light:hover { background: rgb(255 255 255 / 0.12); border-color: var(--white); color: var(--white); }
    @media (max-width: 900px) {
      :host { gap: 48px; }
      .partners { margin-top: 0; }
      .no-jobs { flex-direction: column; text-align: center; padding: 28px 20px; }
      .no-jobs-actions { justify-content: center; }
    }
  `,
})
export class Home {
  private readonly api = inject(PublicService);

  readonly jobs = toSignal(
    this.api.jobs({ size: RECENT_JOBS }).pipe(
      map((page) => ({ items: page.items, total: page.total, failed: false })),
      catchError(() => of({ items: [] as Job[], total: 0, failed: true })),
    ),
  );

  /** Companies with open roles first, then the rest. */
  readonly companies = toSignal(
    this.api.companies().pipe(
      map((list) => [...list].sort((a, b) => (b.openJobs ?? 0) - (a.openJobs ?? 0)).slice(0, PARTNERS_SHOWN)),
      catchError(() => of<Company[]>([])),
    ),
  );
}
