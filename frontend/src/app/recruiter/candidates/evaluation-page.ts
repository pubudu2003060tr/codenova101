import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { EvaluationService } from '../../core/api/evaluation.service';
import { liveResource } from '../../core/live-resource';
import { Match } from '../../core/models';
import { openFileInNewTab } from '../../core/open-file';
import { Chip } from '../../shared/chip';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { CvProfile } from '../../shared/cv-profile';
import { FlagList } from '../../shared/flag-list';
import { InsightGroup, InsightList } from '../../shared/insight-list';
import { MatchColumn } from '../../shared/match-column';
import { CoverageCard, ScoreBreakdown } from '../../shared/score-cards';
import { StatusView } from '../../shared/status-view';
import { SOURCE_LABELS, candidateName, pointsToVerify } from '../recruiter-labels';

/**
 * One candidate's evaluation: coverage, matched and missing requirements with evidence, strengths, points to verify
 * and the profile read from the CV. Advisory only; the decision stays with the recruiter.
 */
@Component({
  selector: 'app-evaluation-page',
  imports: [RouterLink, StatusView, CoverageCard, ScoreBreakdown, InsightList, MatchColumn, CvProfile, FlagList, Chip, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (evaluation.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Evaluation not available</strong><span>{{ error.message }}</span></div>
        <a class="btn" [routerLink]="['/recruiter/jobs', id(), 'candidates']">All candidates</a>
      </div>
    } @else if (evaluation.value(); as e) {
      <a class="back" [routerLink]="['/recruiter/jobs', id(), 'candidates']"><span class="icon" aria-hidden="true">arrow_back</span>All candidates</a>
      <header class="page-header">
        <div>
          <h1>{{ name() }}</h1>
          <p>{{ sourceLabel() }} · {{ e.fileName }}</p>
        </div>
        <div class="header-actions">
          <button type="button" (click)="openCv()"><span class="icon" aria-hidden="true">open_in_new</span>Open CV</button>
          @if (e.outdated && e.status === 'COMPLETED') {
            <button type="button" class="btn-primary" (click)="retry()" [disabled]="evaluation.retrying()">Re-evaluate</button>
          }
          @if (e.source === 'DIRECT_UPLOAD' && e.status !== 'PROCESSING') {
            <button type="button" class="btn-ghost" (click)="confirmDelete.set(true)"><span class="icon" aria-hidden="true">delete</span>Remove</button>
          }
        </div>
      </header>

      @if (e.outdated) {
        <p class="notice" role="status"><span class="icon" aria-hidden="true">history</span>The job text changed after this evaluation. Re-evaluate to use the new requirements.</p>
      }
      @if (e.textTruncated) {
        <p class="notice" role="status"><span class="icon" aria-hidden="true">content_cut</span>This CV was very long; only its first part was evaluated.</p>
      }

      <app-status-view
        [status]="e.status"
        [error]="e.error"
        [retrying]="evaluation.retrying()"
        processingText="Evaluating this CV against the job requirements. This page updates by itself."
        pendingText="Waiting to start. This page updates by itself."
        (retry)="retry()"
      >
        @if (e.score; as score) {
          <div class="summary">
            <app-coverage-card class="card" [score]="score" />
            <app-score-breakdown class="card" [score]="score" />
            <app-insight-list class="card insights" title="Recruiter notes" [groups]="insights()" />
          </div>
        }

        <app-flag-list [securityFlags]="e.securityFlags" />

        <div class="side-by-side">
          <app-match-column title="Matched" [matches]="have()" emptyText="No requirement is fully matched." />
          <app-match-column title="Partial" [matches]="partial()" emptyText="No partially matched requirements." />
          <app-match-column title="Not demonstrated" [matches]="missing()" emptyText="Every requirement is at least partly covered." />
        </div>

        @if (e.interviewQuestions.length) {
          <section class="card">
            <h3>Suggested interview questions</h3>
            <p class="muted small">To check the points to verify. Adapt them to the conversation.</p>
            <ol>
              @for (q of e.interviewQuestions; track $index) { <li>{{ q }}</li> }
            </ol>
          </section>
        }

        @if (e.profile; as profile) {
          <section class="card profile">
            <div class="section-head">
              <h3>Read from the CV</h3>
              <app-chip variant="muted">Extracted by AI</app-chip>
            </div>
            <app-cv-profile [profile]="profile" />
          </section>
        }
        <p class="disclaimer">Advisory only. Coverage reflects CV evidence, not ability. The hiring decision stays with the recruiter.</p>
      </app-status-view>

      <app-confirm-dialog
        [open]="confirmDelete()"
        title="Remove this candidate?"
        message="The evaluation and the uploaded CV are deleted."
        confirmLabel="Remove"
        [danger]="true"
        [busy]="deleting()"
        (confirmed)="remove()"
        (cancelled)="confirmDelete.set(false)"
      />
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading evaluation...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    app-status-view { display: contents; }
    .back { display: inline-flex; align-items: center; gap: 4px; width: fit-content; font-size: 13px; font-weight: 600; }
    .back .icon { font-size: 18px; }
    .page-header { margin: 0; }
    .header-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .notice { display: flex; align-items: center; gap: 8px; margin: 0; padding: 12px 14px; border-radius: 14px; background: var(--accent-soft); color: var(--accent); font-size: 13px; font-weight: 600; }
    .summary { display: grid; grid-template-columns: minmax(260px, 360px) minmax(240px, 312px) 1fr; gap: 16px; align-items: stretch; }
    .side-by-side { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; align-items: start; }
    .section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    h3 { margin: 0; font-size: 16px; }
    .small { margin: 4px 0 0; font-size: 12px; }
    ol { margin: 8px 0 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 14px; }
    .disclaimer { margin: 0; color: var(--muted); font-size: 12px; }
    @media (max-width: 1100px) {
      .summary { grid-template-columns: 1fr 1fr; }
      .insights { grid-column: 1 / -1; }
      .side-by-side { grid-template-columns: 1fr; }
    }
    @media (max-width: 560px) {
      .summary { grid-template-columns: 1fr; }
    }
  `,
})
export class EvaluationPage {
  private readonly api = inject(EvaluationService);
  private readonly router = inject(Router);

  /** Route parameters: the job and the evaluation. */
  readonly id = input.required<string>();
  readonly evaluationId = input.required<string>();

  readonly evaluation = liveResource('EVALUATION', (id) => this.api.get(id));
  readonly confirmDelete = signal(false);
  readonly deleting = signal(false);

  readonly name = computed(() => {
    const e = this.evaluation.value();
    return e ? candidateName(e) : '';
  });
  readonly sourceLabel = computed(() => {
    const e = this.evaluation.value();
    return e ? SOURCE_LABELS[e.source] : '';
  });

  private readonly matches = computed<Match[]>(() => this.evaluation.value()?.matches ?? []);
  readonly have = computed(() => this.matches().filter((m) => m.status === 'MATCHED'));
  readonly partial = computed(() => this.matches().filter((m) => m.status === 'PARTIALLY_MATCHED'));
  readonly missing = computed(() =>
    this.matches().filter((m) => m.status === 'NOT_DEMONSTRATED' || m.status === 'UNVERIFIABLE'),
  );

  readonly insights = computed<InsightGroup[]>(() => {
    const e = this.evaluation.value();
    return e
      ? [
          { label: 'Strengths', items: e.strengths },
          { label: 'Points to verify', items: pointsToVerify(e) },
        ]
      : [];
  });

  constructor() {
    effect(() => {
      const id = this.evaluationId();
      untracked(() => this.evaluation.watch(id));
    });
  }

  retry(): void {
    const e = this.evaluation.value();
    if (e) {
      this.evaluation.retry(this.api.retry(e.id));
    }
  }

  openCv(): void {
    openFileInNewTab(this.api.file(this.evaluationId()));
  }

  remove(): void {
    if (this.deleting()) {
      return;
    }
    this.deleting.set(true);
    this.api.delete(this.evaluationId()).subscribe({
      next: () => void this.router.navigate(['/recruiter/jobs', this.id(), 'candidates']),
      error: () => {
        this.deleting.set(false);
        this.confirmDelete.set(false);
      },
    });
  }
}
