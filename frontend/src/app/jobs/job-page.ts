import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicService } from '../core/api/public.service';
import { ApiError, Job } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { ApplyPanel } from './apply-panel';
import { CompanyLogo } from './company-logo';
import { JobDetails } from './job-details';

/**
 * An open job with apply actions and its company (Figma: "Public / Job details"). Used on the public site and,
 * with `backLink` from the route data, inside the applicant dashboard.
 */
@Component({
  selector: 'app-public-job-page',
  imports: [RouterLink, JobDetails, ApplyPanel, CompanyLogo, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="back" [routerLink]="backLink()"><span class="icon" aria-hidden="true">arrow_back</span>All jobs</a>
    @if (error(); as e) {
      @if (e.code === 'NOT_FOUND') {
        <app-empty-state icon="work_off" title="This job is not open" message="It may have been closed, its deadline may have passed, or the link is wrong.">
          <a class="btn btn-primary" [routerLink]="backLink()">Browse open jobs</a>
        </app-empty-state>
      } @else {
        <div class="status status-failed" role="alert">
          <div class="status-text"><strong>Could not load the job</strong><span>{{ e.message }}</span></div>
          <button type="button" class="btn-primary" (click)="load(id())">Try again</button>
        </div>
      }
    } @else if (job(); as j) {
      <div class="layout">
        <app-job-details [job]="j" />
        <aside>
          <app-apply-panel [job]="j" />
          @if (j.company; as c) {
            <section class="company">
              <div class="company-head">
                <app-company-logo [name]="c.name" [logoUrl]="c.logoUrl" [size]="44" />
                <div>
                  <h2>{{ c.name }}</h2>
                  @if (c.location) { <p>{{ c.location }}</p> }
                </div>
              </div>
              <a class="btn" [routerLink]="['/companies', c.id]">View company</a>
            </section>
          }
        </aside>
      </div>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading job...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    .back { display: inline-flex; align-items: center; gap: 4px; width: fit-content; font-size: 13px; font-weight: 600; }
    .back .icon { font-size: 18px; }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 16px; align-items: start; }
    aside { position: sticky; top: 16px; display: flex; flex-direction: column; gap: 16px; }
    .company { display: flex; flex-direction: column; gap: 12px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .company-head { display: flex; gap: 12px; align-items: center; }
    .company h2 { margin: 0; font-size: 18px; }
    .company p { margin: 2px 0 0; color: var(--muted); font-size: 13px; }
    .company .btn { width: fit-content; }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } aside { position: static; } }
  `,
})
export class PublicJobPage {
  private readonly api = inject(PublicService);

  /** Route parameter. */
  readonly id = input.required<string>();
  /**
   * Route data: where "All jobs" goes. Router input binding sets this to undefined on routes without the data,
   * which replaces the input default, so the fallback is applied in `backLink`.
   */
  readonly backLinkData = input<string | undefined>(undefined, { alias: 'backLink' });
  readonly backLink = computed(() => this.backLinkData() ?? '/jobs');

  readonly job = signal<Job | null>(null);
  readonly error = signal<ApiError | null>(null);
  readonly title = computed(() => this.job()?.title ?? 'Job');

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  load(id: string): void {
    this.job.set(null);
    this.error.set(null);
    this.api.job(id).subscribe({
      next: (job) => this.job.set(job),
      error: (error: ApiError) => this.error.set(error),
    });
  }
}
