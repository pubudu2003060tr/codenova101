import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ComparisonService } from '../../core/api/comparison.service';
import { liveResource } from '../../core/live-resource';
import { ApiError, Comparison } from '../../core/models';
import { EmptyState } from '../../shared/empty-state';
import { InsightGroup, InsightList } from '../../shared/insight-list';
import { JobTabs } from '../jobs/job-tabs';
import { liveJob } from '../jobs/live-job';
import { ComparisonMatrix } from './comparison-matrix';

/**
 * Candidate comparison (Figma: "Recruiter / Comparison"). The matrix, ranking and recommended candidate are built by
 * code and shown at once; the written explanation is AI work that may still be running or may have failed.
 * `?c=<id>` picks a comparison; otherwise the newest is shown.
 */
@Component({
  selector: 'app-comparison-page',
  imports: [DatePipe, RouterLink, JobTabs, ComparisonMatrix, InsightList, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Compare candidates</h1>
        <p>{{ job.value()?.title ?? 'Job' }} · same requirements for everyone</p>
      </div>
      <div class="header-actions">
        @if (history().length > 1) {
          <label class="visually-hidden" for="history">Comparison</label>
          <select id="history" (change)="open($any($event.target).value)">
            @for (item of history(); track item.id) {
              <option [value]="item.id" [selected]="item.id === current()?.id">{{ item.createdAt | date: 'd MMM, HH:mm' }} · {{ names(item) }}</option>
            }
          </select>
        }
        @if (current(); as c) {
          <a class="btn btn-primary" [routerLink]="['/recruiter/jobs', id(), 'graph']" [queryParams]="{ ids: candidateIds(c) }">View knowledge graph</a>
        }
      </div>
    </header>

    <app-job-tabs [jobId]="id()" />

    @if (listError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load comparisons</strong><span>{{ error.message }}</span></div>
        <button type="button" class="btn-primary" (click)="loadHistory()">Try again</button>
      </div>
    } @else if (comparison.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Comparison not available</strong><span>{{ error.message }}</span></div>
        <a class="btn" [routerLink]="['/recruiter/jobs', id(), 'comparison']">Latest comparison</a>
      </div>
    } @else if (current(); as c) {
      @if (c.outdated) {
        <p class="notice" role="status"><span class="icon" aria-hidden="true">history</span>The job changed after this comparison. Re-evaluate the candidates and compare them again for current results.</p>
      }

      <app-comparison-matrix [comparison]="c" />

      <div class="cards">
        <section class="card recommendation">
          @if (c.recommendation; as r) {
            <span class="eyebrow">{{ r.tied ? 'Tied on evidence' : 'Most compatible by evidence' }}</span>
            <h2>{{ r.name }}</h2>
            @switch (c.status) {
              @case ('COMPLETED') {
                @if (r.reasoning) { <p>{{ r.reasoning }}</p> }
              }
              @case ('FAILED') {
                <div class="explain-failed" role="alert">
                  <span>{{ c.error?.message ?? 'The written explanation could not be created.' }} The ranking above is still valid.</span>
                  <button type="button" class="btn-primary" (click)="retry(c)" [disabled]="comparison.retrying()">{{ comparison.retrying() ? 'Retrying...' : 'Retry' }}</button>
                </div>
              }
              @default {
                <p class="status status-processing" role="status"><span class="spinner" aria-hidden="true"></span>Writing the explanation...</p>
              }
            }
          }
          <p class="notice-text">{{ c.notice }}</p>
        </section>
        <section class="card">
          <h2 class="small">Trade-offs</h2>
          @if (c.status === 'COMPLETED') {
            <ul>
              @for (item of c.tradeOffs; track $index) { <li>{{ item }}</li> } @empty { <li class="muted">No trade-offs noted.</li> }
            </ul>
          } @else if (c.status !== 'FAILED') {
            <p class="muted">Shown when the explanation is ready.</p>
          } @else {
            <p class="muted">Not available.</p>
          }
        </section>
      </div>

      @if (c.status === 'COMPLETED') {
        <div class="cards">
          @if (c.summary) {
            <section class="card"><h2 class="small">Summary</h2><p>{{ c.summary }}</p></section>
          }
          <app-insight-list class="card" title="Details" [groups]="insights()" />
        </div>
      }
    } @else if (history().length === 0 && loaded()) {
      <app-empty-state icon="view_column_2" title="No comparisons yet" message="Select 2 to 5 completed candidates on the Candidates page, then choose Compare selected.">
        <a class="btn btn-primary" [routerLink]="['/recruiter/jobs', id(), 'candidates']">Go to candidates</a>
      </app-empty-state>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading comparison...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .header-actions { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .header-actions select { width: auto; min-height: 42px; padding: 0 14px; border-radius: var(--radius-pill); }
    .notice { display: flex; align-items: center; gap: 8px; margin: 0; padding: 12px 14px; border-radius: 14px; background: var(--accent-soft); color: var(--accent); font-size: 13px; font-weight: 600; }
    .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
    .card { display: flex; flex-direction: column; gap: 8px; }
    .eyebrow { color: var(--accent); font-size: 12px; font-weight: 600; }
    h2 { margin: 0; font-size: 24px; font-weight: 600; }
    h2.small { font-size: 16px; }
    .card p { margin: 0; font-size: 14px; }
    .card p.muted { color: var(--muted); }
    .notice-text { color: var(--muted); font-size: 12px !important; }
    ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
    .explain-failed { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; border: 1px solid var(--danger-border); border-radius: 12px; background: var(--danger-bg); font-size: 13px; }
    @media (max-width: 900px) { .cards { grid-template-columns: 1fr; } }
  `,
})
export class ComparisonPage {
  private readonly api = inject(ComparisonService);
  private readonly router = inject(Router);

  /** Route parameter: the job id. */
  readonly id = input.required<string>();
  /** Query parameter: the comparison to show. */
  readonly c = input<string | undefined>();

  readonly job = liveJob();
  readonly comparison = liveResource('COMPARISON', (id) => this.api.get(id));
  readonly history = signal<Comparison[]>([]);
  readonly loaded = signal(false);
  readonly listError = signal<ApiError | null>(null);

  readonly current = computed(() => this.comparison.value());

  readonly insights = computed<InsightGroup[]>(() => {
    const c = this.current();
    return c
      ? [
          { label: 'Similarities', items: c.similarities },
          { label: 'Differences', items: c.differences },
          { label: 'Points to verify', items: c.pointsToVerify },
        ]
      : [];
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.job.watch(id);
        this.loadHistory();
      });
    });
    // Follow the chosen comparison; without `?c` the newest one is chosen when the history arrives.
    effect(() => {
      const chosen = this.c() ?? this.history()[0]?.id;
      if (chosen) {
        untracked(() => {
          if (this.comparison.value()?.id !== chosen) {
            this.comparison.watch(chosen);
          }
        });
      }
    });
  }

  loadHistory(): void {
    this.listError.set(null);
    this.api.list(this.id()).subscribe({
      next: (items) => {
        this.history.set(items);
        this.loaded.set(true);
      },
      error: (error: ApiError) => this.listError.set(error),
    });
  }

  open(id: string): void {
    void this.router.navigate([], { queryParams: { c: id }, replaceUrl: true });
  }

  retry(c: Comparison): void {
    this.comparison.retry(this.api.retry(c.id));
  }

  names(c: Comparison): string {
    return c.candidates.map((candidate) => candidate.name).join(', ');
  }

  candidateIds(c: Comparison): string {
    return c.candidates.map((candidate) => candidate.evaluationId).join(',');
  }
}
