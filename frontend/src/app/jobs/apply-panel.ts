import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApplicationService } from '../core/api/application.service';
import { AuthService } from '../core/auth.service';
import { Application, Job } from '../core/models';
import { NotificationService } from '../core/notification.service';
import { ApplicationStatusChip } from '../shared/application-status-chip';
import { ApplyDialog } from './apply-dialog';

/**
 * Apply and analyse actions next to a job (Figma: side card on "Public / Job details"). Visitors are sent to log in
 * and come back; applicants apply with a CV or see their application; recruiters only read.
 */
@Component({
  selector: 'app-apply-panel',
  imports: [DatePipe, RouterLink, ApplicationStatusChip, ApplyDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let j = job();
    @if (j.deadline) {
      <p class="deadline"><span class="icon" aria-hidden="true">event</span>Apply by {{ j.deadline | date: 'd MMM y' }}</p>
    }

    @switch (role()) {
      @case ('APPLICANT') {
        @if (application(); as a) {
          <div class="applied">
            <span class="icon" aria-hidden="true">check_circle</span>
            <div>
              <strong>Applied {{ a.appliedAt | date: 'd MMM y' }}</strong>
              <app-application-status-chip [status]="a.status" />
            </div>
          </div>
          <a class="btn btn-block" routerLink="/applicant/applications">My applications</a>
        } @else if (closed()) {
          <p class="closed" role="status"><span class="icon" aria-hidden="true">block</span>This job no longer accepts applications.</p>
        } @else {
          <button type="button" class="btn-primary btn-block" (click)="dialogOpen.set(true)" [disabled]="checking()">Apply for this job</button>
        }
        @if (!closed()) {
          <a class="btn btn-block" routerLink="/applicant/analyses/new" [queryParams]="{ jobId: j.id }">Analyse my CV</a>
          <p class="note">Analysing never sends your CV to the company.</p>
        }
        <app-apply-dialog [job]="j" [open]="dialogOpen()" (applied)="onApplied($event)" (closed)="dialogOpen.set(false)" (jobUnavailable)="closed.set(true)" />
      }
      @case ('RECRUITER') {
        <p class="note">You are signed in as a recruiter. Applicants apply and analyse their CV from this page.</p>
        <a class="btn btn-block" routerLink="/recruiter/jobs">My jobs</a>
      }
      @default {
        <a class="btn btn-primary btn-block" routerLink="/applicant/login" [queryParams]="{ returnUrl: '/jobs/' + j.id }">Log in to apply</a>
        <a class="btn btn-block" routerLink="/applicant/register" [queryParams]="{ returnUrl: '/jobs/' + j.id }">Create a free account</a>
        <p class="note">Sign in to apply, or to check your CV against this job and get a learning plan for what is missing. Analysing never sends your CV to the company.</p>
      }
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .deadline { display: flex; align-items: center; gap: 6px; margin: 0 0 4px; color: var(--muted); font-size: 13px; font-weight: 500; }
    .deadline .icon { font-size: 18px; }
    .note { margin: 2px 0 0; color: var(--muted); font-size: 12px; }
    .applied { display: flex; gap: 10px; align-items: center; padding: 12px; border-radius: 14px; background: var(--accent-soft); }
    .applied > .icon { color: var(--accent); font-size: 26px; }
    .applied div { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
    .applied strong { font-size: 14px; }
    .closed { display: flex; align-items: center; gap: 8px; margin: 0; padding: 12px; border-radius: 14px; background: var(--canvas); font-size: 14px; font-weight: 500; }
  `,
})
export class ApplyPanel {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApplicationService);
  private readonly notifications = inject(NotificationService);

  readonly job = input.required<Job>();

  readonly role = computed(() => (this.auth.isLoggedIn() ? this.auth.user()?.role ?? null : null));
  readonly application = signal<Application | null>(null);
  readonly checking = signal(false);
  readonly dialogOpen = signal(false);
  /** Set when applying failed because the job was closed after this page loaded. */
  readonly closed = signal(false);

  constructor() {
    // An applicant may already have applied: look it up once per job.
    effect(() => {
      const jobId = this.job().id;
      untracked(() => this.closed.set(false));
      if (this.role() === 'APPLICANT') {
        untracked(() => this.loadApplication(jobId));
      }
    });
  }

  onApplied(application: Application | null): void {
    this.dialogOpen.set(false);
    if (application) {
      this.application.set(application);
      this.notifications.info('Application sent. The company will review it.');
    } else {
      this.loadApplication(this.job().id);
      this.notifications.info('You have already applied to this job.');
    }
  }

  private loadApplication(jobId: string): void {
    this.checking.set(true);
    this.api.mine(jobId, 1).subscribe({
      next: (page) => {
        this.checking.set(false);
        this.application.set(page.items[0] ?? null);
      },
      error: () => this.checking.set(false),
    });
  }
}
