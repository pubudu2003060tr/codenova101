import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { merge } from 'rxjs';
import { ApplicationService } from '../../core/api/application.service';
import { ApiError, Application } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { ApplicationStatusChip } from '../../shared/application-status-chip';
import { EmptyState } from '../../shared/empty-state';
import { ListRow } from '../../shared/list-row';

/** The applicant's applications, newest first. Reloads when a recruiter changes a status (APPLICATION event). */
@Component({
  selector: 'app-applications-page',
  imports: [DatePipe, RouterLink, ListRow, ApplicationStatusChip, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>My applications</h1>
        <p>Status changes appear here as soon as the company updates them.</p>
      </div>
      <a class="btn btn-primary" routerLink="/applicant/jobs"><span class="icon" aria-hidden="true">search</span>Find jobs</a>
    </header>

    @if (error(); as e) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load your applications</strong><span>{{ e.message }}</span></div>
        <button type="button" class="btn-primary" (click)="load()">Try again</button>
      </div>
    } @else if (applications(); as list) {
      <div class="list">
        @for (a of list; track a.id) {
          <app-list-row
            icon="send"
            [title]="a.job.title + (a.job.companyName ? ' · ' + a.job.companyName : '')"
            [subtitle]="'Applied ' + (a.appliedAt | date: 'd MMM y') + (a.cv.fileName ? ' with ' + a.cv.fileName : '') + (a.job.status === 'CLOSED' ? ' · Job closed' : '')"
            [link]="['/applicant/jobs', a.job.id]"
          >
            <span class="updated">Updated {{ a.updatedAt | date: 'd MMM' }}</span>
            <app-application-status-chip [status]="a.status" />
          </app-list-row>
        } @empty {
          <app-empty-state icon="send" title="No applications yet" message="Find a job you like, check how your CV matches it, then apply in a few clicks.">
            <a class="btn btn-primary" routerLink="/applicant/jobs">Find jobs</a>
          </app-empty-state>
        }
      </div>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading applications...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .list { display: flex; flex-direction: column; gap: 12px; }
    .updated { color: var(--muted); font-size: 12px; }
  `,
})
export class ApplicationsPage {
  private readonly api = inject(ApplicationService);
  readonly applications = signal<Application[] | null>(null);
  readonly error = signal<ApiError | null>(null);

  constructor() {
    const realtime = inject(RealtimeService);
    merge(realtime.on('APPLICATION'), realtime.connected$)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.load());
    this.load();
  }

  load(): void {
    this.error.set(null);
    this.api.mine().subscribe({
      next: (page) => this.applications.set(page.items),
      error: (error: ApiError) => this.error.set(error),
    });
  }
}
