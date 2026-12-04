import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { filter, merge } from 'rxjs';
import { ApplicationService } from '../../core/api/application.service';
import { ApiError, ApplicationStatus, RecruiterApplication, StatusEvent } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { EmptyState } from '../../shared/empty-state';
import { APPLICATION_STATUS_LABELS } from '../../shared/labels';
import { JobTabs } from '../jobs/job-tabs';
import { liveJob } from '../jobs/live-job';

/** Statuses a recruiter can set; SUBMITTED is only the starting point. */
const SETTABLE: ApplicationStatus[] = ['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'ACCEPTED'];

/**
 * Applications to one job (Figma: "Recruiter / Applications"): applicant, date, coverage, a status menu and the
 * evaluation. New applications and finished evaluations appear by themselves.
 */
@Component({
  selector: 'app-recruiter-applications-page',
  imports: [DatePipe, RouterLink, JobTabs, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Applications</h1>
        <p>{{ job.value()?.title ?? 'Job' }} · {{ applications()?.length ?? 0 }} {{ applications()?.length === 1 ? 'applicant' : 'applicants' }}</p>
      </div>
    </header>

    <app-job-tabs [jobId]="id()" />

    @if (error(); as e) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load applications</strong><span>{{ e.message }}</span></div>
        <button type="button" class="btn-primary" (click)="load()">Try again</button>
      </div>
    } @else if (applications(); as list) {
      @if (list.length) {
        <div class="table-card">
          <table>
            <thead>
              <tr>
                <th scope="col">Applicant</th>
                <th scope="col">Applied</th>
                <th scope="col">Coverage</th>
                <th scope="col">Status</th>
                <th scope="col">Evaluation</th>
              </tr>
            </thead>
            <tbody>
              @for (a of list; track a.id) {
                @let name = a.applicant?.name ?? 'Former applicant';
                <tr>
                  <td>
                    <strong>{{ name }}</strong>
                    @if (a.applicant; as p) {
                      @if (p.title) { <small>{{ p.title }}</small> }
                      <span class="contact">
                        <a [href]="'mailto:' + p.email" [attr.aria-label]="'Email ' + p.name"><span class="icon" aria-hidden="true">mail</span>{{ p.email }}</a>
                        @if (p.phone) {
                          <a [href]="'tel:' + p.phone" [attr.aria-label]="'Call ' + p.name"><span class="icon" aria-hidden="true">call</span>{{ p.phone }}</a>
                        }
                        @for (link of p.links; track link) {
                          <a [href]="link" target="_blank" rel="noopener noreferrer" [attr.aria-label]="'Link: ' + link"><span class="icon" aria-hidden="true">link</span></a>
                        }
                      </span>
                    } @else {
                      <small>This account no longer exists.</small>
                    }
                    @if (a.cv.fileName) {
                      <small class="file"><span class="icon" aria-hidden="true">description</span>{{ a.cv.fileName }}</small>
                    }
                  </td>
                  <td data-label="Applied">{{ a.appliedAt | date: 'd MMM y' }}</td>
                  <td data-label="Coverage">
                    @if (a.coverage !== null) {
                      <strong>{{ a.coverage }}%</strong>
                    } @else if (a.evaluationStatus === 'FAILED') {
                      <span class="muted">Failed</span>
                    } @else {
                      <span class="muted"><span class="spinner" aria-hidden="true"></span> Evaluating</span>
                    }
                  </td>
                  <td data-label="Status">
                    <label class="visually-hidden" [for]="'status-' + a.id">Status of {{ name }}</label>
                    <select #select class="status-select" [id]="'status-' + a.id" [disabled]="busyId() === a.id" (change)="setStatus(a, select)">
                      @if (a.status === 'SUBMITTED') {
                        <option value="SUBMITTED" selected disabled>{{ labels.SUBMITTED }}</option>
                      }
                      @for (s of settable; track s) {
                        <option [value]="s" [selected]="a.status === s">{{ labels[s] }}</option>
                      }
                    </select>
                  </td>
                  <td class="eval-cell">
                    @if (a.evaluationId) {
                      <a class="btn" [routerLink]="['/recruiter/jobs', id(), 'candidates', a.evaluationId]">View evaluation</a>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="muted note">Applicants are emailed when you change their status. Changing it back is allowed.</p>
      } @else {
        <app-empty-state icon="inbox" title="No applications yet" [message]="job.value()?.status === 'PUBLISHED' ? 'Applicants who apply on the public job page appear here with their evaluation.' : 'Publish the job so applicants can find it and apply.'">
          <a class="btn btn-primary" [routerLink]="['/recruiter/jobs', id()]">{{ job.value()?.status === 'PUBLISHED' ? 'View job' : 'Open job to publish' }}</a>
        </app-empty-state>
      }
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading applications...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .table-card { padding: 8px 20px; border-radius: var(--radius-card); background: var(--white); overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 14px 12px 14px 0; border-bottom: 1px solid var(--line); text-align: left; vertical-align: middle; font-size: 14px; }
    thead th { color: var(--muted); font-size: 13px; font-weight: 500; }
    tbody tr:last-child td { border-bottom: 0; }
    td strong { display: block; font-weight: 600; }
    td small { display: block; color: var(--muted); font-size: 12px; }
    .contact { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 4px; }
    .contact a { display: inline-flex; align-items: center; gap: 3px; color: var(--muted); font-size: 12px; }
    .contact a:hover { color: var(--accent); }
    .contact .icon, .file .icon { font-size: 16px; }
    .file { display: inline-flex !important; align-items: center; gap: 3px; margin-top: 4px; }
    .status-select { width: auto; min-width: 160px; min-height: 40px; padding: 0 14px; border-radius: var(--radius-pill); font-weight: 600; }
    .spinner { width: 12px; height: 12px; vertical-align: -2px; }
    .note { margin: 0; font-size: 12px; }
    /* Phones: one card per applicant; each value shows its column name. */
    @media (max-width: 640px) {
      .table-card { padding: 0; background: transparent; }
      table, tbody, tr, td { display: block; width: 100%; }
      thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
      tr { margin-bottom: 12px; padding: 16px; border-radius: var(--radius-card); background: var(--white); }
      td { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line); }
      td:first-child { display: block; padding-top: 0; }
      td[data-label]::before { content: attr(data-label); color: var(--muted); font-size: 13px; }
      tbody tr:last-child td:not(:last-child) { border-bottom: 1px solid var(--line); }
      tbody tr td:last-child { border-bottom: 0; padding-bottom: 0; }
      .eval-cell .btn { width: 100%; }
      .status-select { min-width: 0; }
    }
  `,
})
export class RecruiterApplicationsPage {
  private readonly api = inject(ApplicationService);

  /** Route parameter: the job id. */
  readonly id = input.required<string>();

  readonly job = liveJob();
  readonly applications = signal<RecruiterApplication[] | null>(null);
  readonly error = signal<ApiError | null>(null);
  readonly busyId = signal<string | null>(null);
  readonly settable = SETTABLE;
  readonly labels = APPLICATION_STATUS_LABELS;

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.job.watch(id);
        this.load();
      });
    });
    // New applications and finished evaluations for this job refresh the table.
    const realtime = inject(RealtimeService);
    const forThisJob = filter((e: StatusEvent) => e.jobId === this.id());
    merge(realtime.on('APPLICATION').pipe(forThisJob), realtime.on('EVALUATION').pipe(forThisJob), realtime.connected$)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load());
  }

  load(): void {
    this.error.set(null);
    this.api.forJob(this.id()).subscribe({
      next: (list) => this.applications.set(list),
      error: (error: ApiError) => this.error.set(error),
    });
  }

  setStatus(application: RecruiterApplication, select: HTMLSelectElement): void {
    const status = select.value as ApplicationStatus;
    if (status === application.status || this.busyId()) {
      select.value = application.status;
      return;
    }
    this.busyId.set(application.id);
    this.api.setStatus(application.id, status).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.applications.update((list) => (list ?? []).map((a) => (a.id === updated.id ? updated : a)));
      },
      error: () => {
        this.busyId.set(null);
        // The saved status did not change, so Angular would not update the menu: put it back by hand.
        select.value = application.status;
      },
    });
  }
}
