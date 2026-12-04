import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicService } from '../core/api/public.service';
import { ApiError, CompanyDetails } from '../core/models';
import { CompanyLogo } from '../jobs/company-logo';
import { JobCard } from '../jobs/job-card';
import { EmptyState } from '../shared/empty-state';

/** `/companies/:id`: the company profile and its open jobs. */
@Component({
  selector: 'app-company-page',
  imports: [RouterLink, CompanyLogo, JobCard, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="back" routerLink="/companies"><span class="icon" aria-hidden="true">arrow_back</span>All companies</a>
    @if (error(); as e) {
      @if (e.code === 'NOT_FOUND') {
        <app-empty-state icon="apartment" title="Company not found" [message]="e.message">
          <a class="btn btn-primary" routerLink="/companies">All companies</a>
        </app-empty-state>
      } @else {
        <div class="status status-failed" role="alert">
          <div class="status-text"><strong>Could not load the company</strong><span>{{ e.message }}</span></div>
          <button type="button" class="btn-primary" (click)="load(id())">Try again</button>
        </div>
      }
    } @else if (details(); as d) {
      @let c = d.company;
      <section class="profile">
        <app-company-logo [name]="c.name" [logoUrl]="c.logoUrl" [size]="80" />
        <div class="info">
          <h1>{{ c.name }}</h1>
          <p class="meta">{{ meta(c.industry, c.location) }}</p>
          @if (c.description) { <p class="about">{{ c.description }}</p> }
          <div class="links">
            @if (c.website) {
              <a class="btn" [href]="c.website" target="_blank" rel="noopener noreferrer"><span class="icon" aria-hidden="true">language</span>Website</a>
            }
            @if (c.contactEmail) {
              <a class="btn" [href]="'mailto:' + c.contactEmail"><span class="icon" aria-hidden="true">mail</span>{{ c.contactEmail }}</a>
            }
          </div>
        </div>
      </section>

      <section class="jobs" aria-labelledby="open-title">
        <h2 id="open-title">Open roles <span class="muted">· {{ d.jobs.length }}</span></h2>
        @if (d.jobs.length) {
          <div class="grid">
            @for (job of d.jobs; track job.id) { <app-job-card [job]="job" [link]="['/jobs', job.id]" /> }
          </div>
        } @else {
          <app-empty-state icon="work_history" title="No open roles right now" message="Check back soon, or browse other companies' jobs.">
            <a class="btn btn-primary" routerLink="/jobs">Browse all jobs</a>
          </app-empty-state>
        }
      </section>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading company...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .back { display: inline-flex; align-items: center; gap: 4px; width: fit-content; font-size: 13px; font-weight: 600; }
    .back .icon { font-size: 18px; }
    .profile { display: flex; gap: 24px; align-items: flex-start; padding: 32px; border-radius: var(--radius-xl); background: var(--white); }
    .info { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
    h1 { margin: 0; font-size: 34px; letter-spacing: -0.01em; }
    .meta { margin: 0; color: var(--muted); font-size: 14px; }
    .about { margin: 4px 0 0; max-width: 760px; font-size: 15px; line-height: 1.6; white-space: pre-line; }
    .links { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
    .jobs { display: flex; flex-direction: column; gap: 16px; }
    .jobs h2 { margin: 0; font-size: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
    @media (max-width: 700px) { .profile { flex-direction: column; padding: 24px; } }
  `,
})
export class CompanyPage {
  private readonly api = inject(PublicService);

  /** Route parameter. */
  readonly id = input.required<string>();
  readonly details = signal<CompanyDetails | null>(null);
  readonly error = signal<ApiError | null>(null);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  load(id: string): void {
    this.details.set(null);
    this.error.set(null);
    this.api.company(id).subscribe({
      next: (details) => this.details.set(details),
      error: (error: ApiError) => this.error.set(error),
    });
  }

  meta(...parts: (string | null)[]): string {
    return parts.filter(Boolean).join(' · ');
  }
}
