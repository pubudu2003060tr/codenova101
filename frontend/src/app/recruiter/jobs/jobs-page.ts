import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RecruiterJobService } from '../../core/api/recruiter-job.service';
import { liveList } from '../../core/live-resource';
import { Job } from '../../core/models';
import { TaskStatusChip } from '../../shared/chip';
import { EmptyState } from '../../shared/empty-state';
import { ListRow } from '../../shared/list-row';
import { JobStatusChip } from './job-status-chip';

const PICK_LABELS: Record<string, string> = {
  applications: 'applications',
  candidates: 'candidates',
  comparison: 'candidate comparison',
  graph: 'knowledge graph',
};

/**
 * The company's jobs, newest first. With `?pick=<section>` (from the sidebar) it asks the recruiter to choose a job
 * and each row opens that section of the job.
 */
@Component({
  selector: 'app-jobs-page',
  imports: [RouterLink, ListRow, JobStatusChip, TaskStatusChip, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>{{ pickLabel() ? 'Choose a job' : 'Jobs' }}</h1>
        <p>{{ pickLabel() ? 'Pick the job whose ' + pickLabel() + ' you want to open.' : 'Post roles, then evaluate and compare candidates against the same requirements.' }}</p>
      </div>
      <div class="header-actions">
        @if (pickLabel()) {
          <a class="btn" routerLink="/recruiter/jobs">All jobs</a>
        }
        <a class="btn btn-primary" routerLink="/recruiter/jobs/new">
          <span class="icon" aria-hidden="true">add</span>New job
        </a>
      </div>
    </header>

    @if (jobs.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load your jobs</strong><span>{{ error.message }}</span></div>
        <button type="button" class="btn-primary" (click)="jobs.reload()">Try again</button>
      </div>
    } @else if (jobs.items(); as items) {
      <div class="list">
        @for (job of items; track job.id) {
          <app-list-row icon="work" [title]="job.title" [subtitle]="subtitle(job)" [link]="link(job)">
            @if (job.requirementsStatus !== 'COMPLETED') {
              <app-task-status-chip [status]="job.requirementsStatus" title="Requirement extraction" />
            }
            <span class="count" title="Evaluated candidates"><span class="icon" aria-hidden="true">group</span>{{ job.candidateCount ?? 0 }}</span>
            <app-job-status-chip [status]="job.status" />
          </app-list-row>
        } @empty {
          <app-empty-state icon="work" title="No jobs yet" message="Create a job to evaluate candidate CVs against its requirements. A company profile is needed first.">
            <div class="empty-actions">
              <a class="btn" routerLink="/recruiter/company">Company profile</a>
              <a class="btn btn-primary" routerLink="/recruiter/jobs/new">Create a job</a>
            </div>
          </app-empty-state>
        }
      </div>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading jobs...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .header-actions, .empty-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .list { display: flex; flex-direction: column; gap: 12px; }
    .count { display: inline-flex; align-items: center; gap: 4px; color: var(--muted); font-size: 13px; font-weight: 600; }
    .count .icon { font-size: 18px; }
  `,
})
export class JobsPage {
  private readonly api = inject(RecruiterJobService);
  private readonly datePipe = new DatePipe('en-US');

  /** Query parameter from the sidebar: the job section to open. */
  readonly pick = input<string | undefined>();
  readonly pickLabel = computed(() => PICK_LABELS[this.pick() ?? ''] ?? null);

  /** Jobs whose requirements are still being extracted are followed until they finish. */
  readonly jobs = liveList(
    'JOB_REQUIREMENTS',
    () => this.api.list(),
    (id) => this.api.get(id),
    { statusOf: (job) => job.requirementsStatus },
  );

  link(job: Job): unknown[] {
    const section = this.pickLabel() ? this.pick() : null;
    return section ? ['/recruiter/jobs', job.id, section] : ['/recruiter/jobs', job.id];
  }

  subtitle(job: Job): string {
    return [
      job.location,
      job.deadline ? `Closes ${this.datePipe.transform(job.deadline, 'd MMM y')}` : null,
      job.publishedAt ? `Published ${this.datePipe.transform(job.publishedAt, 'd MMM y')}` : 'Not published',
    ].filter(Boolean).join(' · ');
  }
}

