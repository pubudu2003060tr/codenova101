import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, filter, map, of, switchMap } from 'rxjs';
import { AnalysisService } from '../../core/api/analysis.service';
import { RoadmapService } from '../../core/api/roadmap.service';
import { liveResource } from '../../core/live-resource';
import { Roadmap } from '../../core/models';
import { StatusView } from '../../shared/status-view';
import { RoadmapForm } from './roadmap-form';
import { RoadmapMap } from './roadmap-map';

/**
 * Upskilling roadmap: a map from start to finish with each milestone, its skills and their subtopics, the portfolio
 * projects and the disclaimer. "New roadmap" opens the form to generate another timeframe for the same analysis.
 */
@Component({
  selector: 'app-roadmap-page',
  imports: [RouterLink, StatusView, RoadmapForm, RoadmapMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (roadmap.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Roadmap not available</strong><span>{{ error.message }}</span></div>
        <a class="btn" routerLink="/applicant/roadmaps">All roadmaps</a>
      </div>
    } @else if (roadmap.value(); as r) {
      <header class="page-header">
        <div>
          <h1>{{ r.weeks }}-week roadmap</h1>
          <p>{{ subtitle() }}</p>
        </div>
        <div class="header-actions">
          <a class="btn" [routerLink]="['/applicant/analyses', r.analysisId]">Back to analysis</a>
          <button type="button" class="btn-primary" (click)="showForm.set(!showForm())" [attr.aria-expanded]="showForm()">
            New roadmap
          </button>
        </div>
      </header>

      @if (showForm()) {
        <app-roadmap-form class="card" [analysisId]="r.analysisId" (created)="openRoadmap($event)" />
      }

      <app-status-view
        [status]="r.status"
        [error]="r.error"
        [retrying]="roadmap.retrying()"
        processingText="Building your roadmap. This page updates by itself."
        pendingText="Waiting to start. This page updates by itself."
        (retry)="retry(r.id)"
      >
        <app-roadmap-map [roadmap]="r" [requirementNames]="requirementNames()" />
        <p class="disclaimer">{{ r.disclaimer }}</p>
      </app-status-view>

      @if (r.status !== 'COMPLETED') {
        <p class="disclaimer">{{ r.disclaimer }}</p>
      }
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading roadmap...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    app-status-view { display: contents; }
    .header-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .disclaimer { margin: 0; color: var(--muted); font-size: 12px; }
  `,
})
export class RoadmapPage {
  private readonly api = inject(RoadmapService);
  private readonly analyses = inject(AnalysisService);
  private readonly router = inject(Router);

  /** Route parameter. */
  readonly id = input.required<string>();

  readonly roadmap = liveResource('ROADMAP', (id) => this.api.get(id));
  readonly showForm = signal(false);

  readonly subtitle = computed(() => {
    const r = this.roadmap.value();
    if (!r) {
      return '';
    }
    return [r.jobTitle, r.hoursPerWeek ? `${r.hoursPerWeek} hours per week` : null].filter(Boolean).join(' · ');
  });

  /** Requirement names from the analysis, to show which gaps each project closes. */
  readonly requirementNames = toSignal(
    toObservable(this.roadmap.value).pipe(
      map((r) => r?.analysisId),
      filter((id): id is string => !!id),
      distinctUntilChanged(),
      switchMap((id) => this.analyses.get(id).pipe(catchError(() => of(null)))),
      map((analysis) => Object.fromEntries((analysis?.matches ?? []).map((m) => [m.requirementId, m.name]))),
    ),
    { initialValue: {} as Record<string, string> },
  );

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.showForm.set(false);
        this.roadmap.watch(id);
      });
    });
  }

  retry(id: string): void {
    this.roadmap.retry(this.api.retry(id));
  }

  openRoadmap(roadmap: Roadmap): void {
    void this.router.navigate(['/applicant/roadmaps', roadmap.id]);
  }
}
