import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CompanyService } from '../../core/api/company.service';
import { RecruiterJobService } from '../../core/api/recruiter-job.service';
import { ApiError, Job } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { EmptyState } from '../../shared/empty-state';
import { JobForm } from './job-form';

/**
 * `/recruiter/jobs/new` and `/recruiter/jobs/:id/edit`. A new job needs a company profile first, so the page checks
 * for it and links to the company page when it is missing.
 */
@Component({
  selector: 'app-job-editor-page',
  imports: [RouterLink, JobForm, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>{{ id() ? 'Edit job' : 'New job' }}</h1>
        <p>{{ id() ? 'Changing the job text extracts the requirements again and marks earlier evaluations as outdated.' : 'Created as a draft. You can evaluate CVs against a draft before you publish it.' }}</p>
      </div>
    </header>

    @if (loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Job not available</strong><span>{{ error.message }}</span></div>
        <a class="btn" routerLink="/recruiter/jobs">All jobs</a>
      </div>
    } @else if (needsCompany()) {
      <app-empty-state icon="apartment" title="Create your company first" message="Jobs are posted by a company. Add your company profile, then come back to create the job.">
        <a class="btn btn-primary" routerLink="/recruiter/company">Create company profile</a>
      </app-empty-state>
    } @else if (ready()) {
      <app-job-form [job]="job()" [submitLabel]="id() ? 'Save changes' : 'Create job'" (saved)="onSaved($event)">
        <a class="btn" [routerLink]="id() ? ['/recruiter/jobs', id()] : '/recruiter/jobs'">Cancel</a>
      </app-job-form>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; max-width: 980px; }
    .page-header { margin: 0; }
  `,
})
export class JobEditorPage {
  private readonly jobs = inject(RecruiterJobService);
  private readonly companies = inject(CompanyService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  /** Route parameter; absent for a new job. */
  readonly id = input<string>();

  readonly job = signal<Job | null>(null);
  readonly ready = signal(false);
  readonly needsCompany = signal(false);
  readonly loadError = signal<ApiError | null>(null);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => (id ? this.loadJob(id) : this.checkCompany()));
    });
  }

  onSaved(job: Job): void {
    this.notifications.info(this.id() ? 'Job saved.' : 'Job created. Extracting its requirements...');
    void this.router.navigate(['/recruiter/jobs', job.id]);
  }

  private loadJob(id: string): void {
    this.ready.set(false);
    this.jobs.get(id).subscribe({
      next: (job) => {
        this.job.set(job);
        this.ready.set(true);
      },
      error: (error: ApiError) => this.loadError.set(error),
    });
  }

  private checkCompany(): void {
    this.companies.get().subscribe({
      next: () => this.ready.set(true),
      error: (error: ApiError) => {
        if (error.code === 'NOT_FOUND') {
          this.needsCompany.set(true);
        } else {
          // Let the form try; the server reports any problem on save.
          this.ready.set(true);
        }
      },
    });
  }
}
