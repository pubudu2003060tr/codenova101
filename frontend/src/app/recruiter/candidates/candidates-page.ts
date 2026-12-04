import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ComparisonService } from '../../core/api/comparison.service';
import { EvaluationService } from '../../core/api/evaluation.service';
import { liveList } from '../../core/live-resource';
import { ApiError, Evaluation } from '../../core/models';
import { TaskStatusChip } from '../../shared/chip';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { EmptyState } from '../../shared/empty-state';
import { StatCard } from '../../shared/stat-card';
import { JobTabs } from '../jobs/job-tabs';
import { liveJob } from '../jobs/live-job';
import { candidateName, isComparable } from '../recruiter-labels';
import { CandidateCard } from './candidate-card';
import { CandidateSearch } from './candidate-search';
import { CandidateUploader } from './candidate-uploader';

const MIN_COMPARE = 2;
const MAX_COMPARE = 5;

/**
 * Candidate evaluations for one job (Figma: "Recruiter / Candidates"). Upload CVs, follow each evaluation, retry
 * failed ones, and select 2-5 completed candidates to compare.
 */
@Component({
  selector: 'app-candidates-page',
  imports: [RouterLink, JobTabs, StatCard, CandidateCard, CandidateUploader, CandidateSearch, TaskStatusChip, EmptyState, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let j = job.value();
    <header class="page-header">
      <div>
        <h1>{{ j?.title ?? 'Candidates' }}</h1>
        <p>{{ summary() }}</p>
      </div>
      <div class="header-actions">
        <button type="button" (click)="showUpload.set(!showUpload())" [attr.aria-expanded]="showUpload()">
          <span class="icon" aria-hidden="true">upload</span>Upload CVs
        </button>
        <button type="button" class="btn-primary" (click)="compare()" [disabled]="selected().length < minCompare || comparing()">
          {{ comparing() ? 'Starting comparison...' : 'Compare selected (' + selected().length + ')' }}
        </button>
      </div>
    </header>

    <app-job-tabs [jobId]="id()" />

    @if (j && j.requirementsStatus !== 'COMPLETED') {
      <p class="notice" role="status">
        <span class="icon" aria-hidden="true">info</span>
        @if (j.requirementsStatus === 'FAILED') {
          Requirement extraction failed, so CVs cannot be evaluated yet. <a [routerLink]="['/recruiter/jobs', id()]">Open the job to retry.</a>
        } @else {
          Requirements are still being extracted. Uploaded CVs are evaluated as soon as they are ready.
        }
      </p>
    }

    @if (showUpload() || (evaluations.items()?.length === 0)) {
      <section class="card">
        <app-candidate-uploader [jobId]="id()" (uploaded)="onUploaded($event)" />
      </section>
    }

    @if (compareError(); as message) {
      <p class="form-error" role="alert">{{ message }}</p>
    }

    @if (evaluations.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load candidates</strong><span>{{ error.message }}</span></div>
        <button type="button" class="btn-primary" (click)="evaluations.reload()">Try again</button>
      </div>
    } @else if (evaluations.items(); as items) {
      <div class="stats">
        <app-stat-card label="Candidates" [value]="items.length" />
        <app-stat-card label="Highest coverage" [value]="highest() === null ? '–' : highest() + '%'" />
        <app-stat-card label="Required items" [value]="requiredCount()" />
        <app-stat-card label="Preferred items" [value]="preferredCount()" />
      </div>

      @if (completed().length) {
        <app-candidate-search [jobId]="id()" />
        <div class="selection-bar">
          <span class="muted">Select {{ minCompare }} to {{ maxCompare }} up-to-date candidates to compare them or view them in the graph.</span>
          @if (selected().length) {
            <a class="link" [routerLink]="['/recruiter/jobs', id(), 'graph']" [queryParams]="{ ids: selected().join(',') }">View selected in graph</a>
            <button type="button" class="btn-ghost" (click)="selected.set([])">Clear</button>
          }
        </div>
        <div class="grid">
          @for (e of completed(); track e.id) {
            <app-candidate-card
              [evaluation]="e"
              [selected]="selected().includes(e.id)"
              [selectDisabled]="selected().length >= maxCompare"
              [busy]="busyId() === e.id"
              (toggle)="toggle(e)"
              (retry)="retry(e)"
            />
          }
        </div>
      }

      @for (e of others(); track e.id) {
        <div class="row" [class.row-failed]="e.status === 'FAILED'">
          <div class="row-text">
            <strong>{{ name(e) }} · <app-task-status-chip [status]="e.status" /></strong>
            <span>{{ e.status === 'FAILED' ? (e.error?.message ?? 'The evaluation failed.') + ' Other candidates are not affected.' : 'Reading the CV and matching it to the requirements...' }}</span>
          </div>
          <div class="row-actions">
            @if (e.status === 'FAILED') {
              <button type="button" class="btn-primary" (click)="retry(e)" [disabled]="busyId() === e.id">{{ busyId() === e.id ? 'Retrying...' : 'Retry' }}</button>
            } @else {
              <span class="spinner" aria-hidden="true"></span>
            }
            @if (e.source === 'DIRECT_UPLOAD' && e.status !== 'PROCESSING') {
              <button type="button" class="btn-ghost" (click)="toDelete.set(e)" [attr.aria-label]="'Remove ' + name(e)"><span class="icon" aria-hidden="true">delete</span></button>
            }
          </div>
        </div>
      }

      @if (!items.length) {
        <app-empty-state icon="group" title="No candidates yet" message="Upload CVs above. Each one is evaluated against this job's requirements." />
      }
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading candidates...</p>
    }

    <app-confirm-dialog
      [open]="!!toDelete()"
      title="Remove this candidate?"
      [message]="'The evaluation and the uploaded CV of ' + (toDelete() ? name(toDelete()!) : '') + ' are deleted.'"
      confirmLabel="Remove"
      [danger]="true"
      [busy]="!!busyId()"
      (confirmed)="remove()"
      (cancelled)="toDelete.set(null)"
    />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .header-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .notice { display: flex; align-items: center; gap: 8px; margin: 0; padding: 12px 14px; border-radius: 14px; background: var(--accent-soft); color: var(--accent); font-size: 13px; font-weight: 600; }
    .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
    .selection-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 13px; }
    .link { font-weight: 600; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; align-items: start; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .row-text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .row-text strong { display: flex; align-items: center; gap: 6px; font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
    .row-text span { color: var(--muted); font-size: 13px; }
    .row-actions { display: flex; align-items: center; gap: 8px; }
    @media (max-width: 900px) { .stats { grid-template-columns: 1fr 1fr; } }
  `,
})
export class CandidatesPage {
  private readonly api = inject(EvaluationService);
  private readonly comparisons = inject(ComparisonService);
  private readonly router = inject(Router);

  /** Route parameter: the job id. */
  readonly id = input.required<string>();

  readonly minCompare = MIN_COMPARE;
  readonly maxCompare = MAX_COMPARE;
  readonly name = candidateName;

  readonly job = liveJob();
  readonly evaluations = liveList('EVALUATION', () => this.api.list(this.id()), (id) => this.api.get(id), { lazy: true });

  readonly showUpload = signal(false);
  readonly selected = signal<string[]>([]);
  readonly comparing = signal(false);
  readonly compareError = signal<string | null>(null);
  readonly busyId = signal<string | null>(null);
  readonly toDelete = signal<Evaluation | null>(null);

  /** Completed candidates by coverage, highest first. */
  readonly completed = computed(() =>
    (this.evaluations.items() ?? [])
      .filter((e) => e.status === 'COMPLETED')
      .sort((a, b) => (b.score?.coverage ?? 0) - (a.score?.coverage ?? 0)),
  );
  /** Waiting, processing and failed candidates. */
  readonly others = computed(() => (this.evaluations.items() ?? []).filter((e) => e.status !== 'COMPLETED'));

  readonly highest = computed(() => {
    const top = this.completed().find((e) => !e.outdated && e.score);
    return top?.score?.coverage ?? null;
  });
  readonly requiredCount = computed(() => this.job.value()?.requirements.filter((r) => r.importance === 'REQUIRED').length ?? 0);
  readonly preferredCount = computed(() => this.job.value()?.requirements.filter((r) => r.importance === 'PREFERRED').length ?? 0);

  readonly summary = computed(() => {
    const items = this.evaluations.items();
    if (!items) {
      return 'Candidate evaluations';
    }
    const failed = items.filter((e) => e.status === 'FAILED').length;
    const running = items.length - this.completed().length - failed;
    return ['Candidate evaluations', `${this.completed().length} completed`, running ? `${running} in progress` : null, failed ? `${failed} failed` : null]
      .filter(Boolean)
      .join(' · ');
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.selected.set([]);
        this.job.watch(id);
        this.evaluations.reload();
      });
    });
  }

  toggle(evaluation: Evaluation): void {
    this.compareError.set(null);
    this.selected.update((ids) =>
      ids.includes(evaluation.id)
        ? ids.filter((id) => id !== evaluation.id)
        : ids.length < MAX_COMPARE && isComparable(evaluation) ? [...ids, evaluation.id] : ids,
    );
  }

  onUploaded(accepted: Evaluation[]): void {
    accepted.forEach((e) => this.evaluations.upsert(e));
  }

  retry(evaluation: Evaluation): void {
    if (this.busyId()) {
      return;
    }
    this.busyId.set(evaluation.id);
    this.selected.update((ids) => ids.filter((id) => id !== evaluation.id));
    this.api.retry(evaluation.id).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.evaluations.upsert(updated);
      },
      error: () => this.busyId.set(null),
    });
  }

  remove(): void {
    const evaluation = this.toDelete();
    if (!evaluation || this.busyId()) {
      return;
    }
    this.busyId.set(evaluation.id);
    this.api.delete(evaluation.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toDelete.set(null);
        this.selected.update((ids) => ids.filter((id) => id !== evaluation.id));
        this.evaluations.remove(evaluation.id);
      },
      error: () => this.busyId.set(null),
    });
  }

  compare(): void {
    const ids = this.selected();
    if (ids.length < MIN_COMPARE || this.comparing()) {
      return;
    }
    this.comparing.set(true);
    this.compareError.set(null);
    this.comparisons.create(this.id(), ids).subscribe({
      next: (comparison) => {
        this.comparing.set(false);
        void this.router.navigate(['/recruiter/jobs', this.id(), 'comparison'], { queryParams: { c: comparison.id } });
      },
      error: (error: ApiError) => {
        this.comparing.set(false);
        this.compareError.set(error.message);
      },
    });
  }
}
