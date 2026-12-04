import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { RecruiterJobService } from '../../core/api/recruiter-job.service';
import { Job } from '../../core/models';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { StatCard } from '../../shared/stat-card';
import { StatusView } from '../../shared/status-view';
import { EMPLOYMENT_TYPE_LABELS } from '../recruiter-labels';
import { JobStatusChip } from './job-status-chip';
import { JobTabs } from './job-tabs';
import { liveJob } from './live-job';
import { RequirementList } from './requirement-list';

/** One job: publish or close it, see the extracted requirements and the job text. */
@Component({
  selector: 'app-job-page',
  imports: [DatePipe, RouterLink, JobTabs, JobStatusChip, StatCard, StatusView, RequirementList, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (job.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Job not available</strong><span>{{ error.message }}</span></div>
        <a class="btn" routerLink="/recruiter/jobs">All jobs</a>
      </div>
    } @else if (job.value(); as j) {
      <header class="page-header">
        <div>
          <h1>{{ j.title }} <app-job-status-chip [status]="j.status" /></h1>
          <p>{{ subtitle() }}</p>
        </div>
        <div class="header-actions">
          <a class="btn" [routerLink]="['/recruiter/jobs', j.id, 'edit']"><span class="icon" aria-hidden="true">edit</span>Edit</a>
          @if (j.status === 'PUBLISHED') {
            <button type="button" (click)="confirmClose.set(true)" [disabled]="busy()">Close job</button>
          } @else {
            <button type="button" class="btn-primary" (click)="run(api.publish(j.id))" [disabled]="busy()">
              {{ j.status === 'CLOSED' ? 'Publish again' : 'Publish' }}
            </button>
          }
        </div>
      </header>

      <app-job-tabs [jobId]="j.id" />

      <div class="stats">
        <app-stat-card label="Candidates" [value]="j.candidateCount ?? 0" />
        <app-stat-card label="Required items" [value]="requiredCount()" />
        <app-stat-card label="Preferred items" [value]="preferredCount()" />
        <app-stat-card label="Deadline" [value]="j.deadline ? (j.deadline | date: 'd MMM y') ?? '' : 'None'" />
      </div>

      <section class="card">
        <div class="section-head">
          <h2>Requirements</h2>
          @if (j.requirementsStatus === 'COMPLETED') {
            <a class="btn btn-primary" [routerLink]="['/recruiter/jobs', j.id, 'candidates']">Evaluate candidates</a>
          }
        </div>
        <app-status-view
          [status]="j.requirementsStatus"
          [error]="j.requirementsError ?? null"
          [retrying]="busy()"
          processingText="Extracting requirements from the job text. This page updates by itself."
          pendingText="Waiting to extract requirements. This page updates by itself."
          (retry)="run(api.retryRequirements(j.id))"
        >
          <app-requirement-list [requirements]="j.requirements" />
        </app-status-view>
      </section>

      <section class="card details">
        <h2>Job text</h2>
        <div class="text-block">
          <h4>Description</h4>
          <p class="pre">{{ j.description }}</p>
        </div>
        @if (j.responsibilities) {
          <div class="text-block">
            <h4>Responsibilities</h4>
            <p class="pre">{{ j.responsibilities }}</p>
          </div>
        }
        <div class="two-col">
          @if (j.requiredSkills.length) {
            <div class="text-block">
              <h4>Required skills</h4>
              <ul class="tags">
                @for (skill of j.requiredSkills; track skill) { <li>{{ skill }}</li> }
              </ul>
            </div>
          }
          @if (j.preferredSkills.length) {
            <div class="text-block">
              <h4>Preferred skills</h4>
              <ul class="tags">
                @for (skill of j.preferredSkills; track skill) { <li class="soft">{{ skill }}</li> }
              </ul>
            </div>
          }
          @if (j.qualifications) {
            <div class="text-block"><h4>Qualifications</h4><p class="pre">{{ j.qualifications }}</p></div>
          }
          @if (j.experience) {
            <div class="text-block"><h4>Experience</h4><p>{{ j.experience }}</p></div>
          }
        </div>
      </section>

      <app-confirm-dialog
        [open]="confirmClose()"
        title="Close this job?"
        message="It stops being listed. Candidates and comparisons stay, and you can publish it again later."
        confirmLabel="Close job"
        [busy]="busy()"
        (confirmed)="run(api.close(j.id)); confirmClose.set(false)"
        (cancelled)="confirmClose.set(false)"
      />
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading job...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    h1 { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    app-status-view { display: contents; }
    .header-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
    .card { display: flex; flex-direction: column; gap: 16px; }
    .section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    h2 { margin: 0; font-size: 18px; }
    h4 { margin: 0 0 6px; font-size: 13px; color: var(--muted); font-weight: 600; }
    .text-block p { margin: 0; font-size: 14px; }
    .pre { white-space: pre-line; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .tags li { padding: 4px 10px; border-radius: var(--radius-pill); background: var(--accent); color: var(--white); font-size: 12px; font-weight: 600; }
    .tags li.soft { background: var(--accent-soft); color: var(--accent); }
    @media (max-width: 900px) { .stats { grid-template-columns: 1fr 1fr; } .two-col { grid-template-columns: 1fr; } }
  `,
})
export class JobPage {
  readonly api = inject(RecruiterJobService);
  private readonly datePipe = new DatePipe('en-US');

  /** Route parameter. */
  readonly id = input.required<string>();

  readonly job = liveJob();
  readonly busy = signal(false);
  readonly confirmClose = signal(false);

  readonly requiredCount = computed(() => this.job.value()?.requirements.filter((r) => r.importance === 'REQUIRED').length ?? 0);
  readonly preferredCount = computed(() => this.job.value()?.requirements.filter((r) => r.importance === 'PREFERRED').length ?? 0);

  readonly subtitle = computed(() => {
    const j = this.job.value();
    if (!j) {
      return '';
    }
    return [
      j.company?.name,
      j.location,
      j.employmentType ? EMPLOYMENT_TYPE_LABELS[j.employmentType] : null,
      j.category,
      j.publishedAt ? `Published ${this.datePipe.transform(j.publishedAt, 'd MMM y')}` : null,
    ].filter(Boolean).join(' · ');
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.job.watch(id));
    });
  }

  /** Runs an action that returns the updated job (publish, close, retry). Errors are shown by the interceptor. */
  run(request: Observable<Job>): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    request.subscribe({
      next: (job) => {
        this.busy.set(false);
        this.job.set(job);
      },
      error: () => this.busy.set(false),
    });
  }
}
