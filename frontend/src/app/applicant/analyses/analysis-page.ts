import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AnalysisService } from '../../core/api/analysis.service';
import { RoadmapService } from '../../core/api/roadmap.service';
import { liveList, liveResource } from '../../core/live-resource';
import { Match, Roadmap } from '../../core/models';
import { TaskStatusChip } from '../../shared/chip';
import { ListRow } from '../../shared/list-row';
import { StatusView } from '../../shared/status-view';
import { RoadmapForm } from '../roadmaps/roadmap-form';
import { analysisTitle } from './analysis-labels';
import { InsightGroup, InsightList } from '../../shared/insight-list';
import { MatchColumn } from '../../shared/match-column';
import { CoverageCard, ScoreBreakdown } from '../../shared/score-cards';

/**
 * Gap analysis result (Figma: "Applicant / Gap analysis"): coverage, breakdown, insights, the three side-by-side
 * columns and the roadmap form. Follows the analysis while it runs.
 */
@Component({
  selector: 'app-analysis-page',
  imports: [
    DatePipe,
    RouterLink,
    StatusView,
    CoverageCard,
    ScoreBreakdown,
    InsightList,
    MatchColumn,
    RoadmapForm,
    ListRow,
    TaskStatusChip,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (analysis.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Analysis not available</strong><span>{{ error.message }}</span></div>
        <a class="btn" routerLink="/applicant/analyses">All analyses</a>
      </div>
    } @else if (analysis.value(); as a) {
      <header class="page-header">
        <div>
          <h1>{{ title() }}</h1>
          <p>{{ a.cv.fileName || 'Deleted CV' }} · analysed {{ a.createdAt | date: 'd MMM y' }}</p>
        </div>
        @if (a.status === 'COMPLETED') {
          <div class="header-actions">
            <a class="btn" routerLink="/applicant/analyses">All analyses</a>
            <button type="button" class="btn-primary" (click)="scrollToRoadmap()">Generate roadmap</button>
          </div>
        }
      </header>

      @if (a.outdated) {
        <p class="notice" role="note">
          The job changed after this analysis. Start a new analysis with the same CV and job to update it.
        </p>
      }

      <app-status-view
        [status]="a.status"
        [error]="a.error"
        [retrying]="analysis.retrying()"
        processingText="Analysing your CV against the job. This page updates by itself."
        pendingText="Waiting to start. This page updates by itself."
        (retry)="retry(a.id)"
      >
        @if (a.score; as score) {
          <div class="summary">
            <app-coverage-card class="card coverage" [score]="score" />
            <app-score-breakdown class="card breakdown" [score]="score" />
            <app-insight-list class="card insights" [groups]="insights()" />
          </div>
        }

        <div class="side-by-side">
          <app-match-column title="What you have" [matches]="have()" emptyText="No requirement is fully matched yet." />
          <app-match-column title="Partial" [matches]="partial()" emptyText="No partially matched requirements." />
          <app-match-column title="Not demonstrated" [matches]="missing()" emptyText="Every requirement is at least partly covered." />
        </div>

        @if (a.cvSuggestions.length) {
          <app-insight-list class="card" title="How to present your CV" [groups]="[{ label: 'Suggestions', items: a.cvSuggestions }]" />
        }

        <section id="roadmap" class="card roadmap" aria-labelledby="roadmap-title">
          <div>
            <h2 id="roadmap-title">Upskilling roadmap</h2>
            <p class="muted">A week-by-week plan to close the gaps above in your own timeframe.</p>
          </div>
          @for (roadmap of roadmapsForThis(); track roadmap.id) {
            <app-list-row
              class="roadmap-row"
              icon="map"
              [title]="roadmap.weeks + '-week roadmap'"
              [subtitle]="(roadmap.hoursPerWeek ? roadmap.hoursPerWeek + ' hours per week · ' : '') + 'created ' + (roadmap.createdAt | date: 'd MMM y')"
              [link]="['/applicant/roadmaps', roadmap.id]"
            >
              <app-task-status-chip [status]="roadmap.status" />
            </app-list-row>
          }
          <app-roadmap-form [analysisId]="a.id" (created)="openRoadmap($event)" />
        </section>
      </app-status-view>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading analysis...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    app-status-view { display: contents; }
    .header-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .notice { margin: 0; padding: 12px 16px; border-radius: 12px; background: var(--warning-bg); color: var(--warning-fg); font-size: 13px; }
    .summary { display: grid; grid-template-columns: minmax(260px, 360px) minmax(240px, 312px) 1fr; gap: 16px; align-items: stretch; }
    .side-by-side { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; align-items: start; }
    .roadmap { display: flex; flex-direction: column; gap: 16px; }
    .roadmap h2 { margin: 0 0 4px; font-size: 20px; }
    .roadmap p { margin: 0; }
    .roadmap-row { background: var(--canvas); }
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
export class AnalysisPage {
  private readonly api = inject(AnalysisService);
  private readonly roadmapApi = inject(RoadmapService);
  private readonly router = inject(Router);

  /** Route parameter. */
  readonly id = input.required<string>();

  readonly analysis = liveResource('ANALYSIS', (id) => this.api.get(id));
  private readonly roadmaps = liveList(
    'ROADMAP',
    () => this.roadmapApi.listForAnalysis(this.id()),
    (id) => this.roadmapApi.get(id),
    { lazy: true },
  );

  readonly title = computed(() => {
    const a = this.analysis.value();
    return a ? analysisTitle(a) : '';
  });
  private readonly matches = computed<Match[]>(() => this.analysis.value()?.matches ?? []);
  readonly have = computed(() => this.matches().filter((m) => m.status === 'MATCHED'));
  readonly partial = computed(() => this.matches().filter((m) => m.status === 'PARTIALLY_MATCHED'));
  readonly missing = computed(() =>
    this.matches().filter((m) => m.status === 'NOT_DEMONSTRATED' || m.status === 'UNVERIFIABLE'),
  );
  readonly insights = computed<InsightGroup[]>(() => {
    const a = this.analysis.value();
    return [
      { label: 'Strengths', items: a?.strengths ?? [] },
      { label: 'To improve', items: a?.improvements ?? [] },
      { label: 'Next steps', items: a?.recommendations ?? [] },
    ];
  });
  readonly roadmapsForThis = computed(() => (this.roadmaps.items() ?? []).filter((r) => r.analysisId === this.id()));

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.analysis.watch(id);
        this.roadmaps.reload();
      });
    });
  }

  retry(id: string): void {
    this.analysis.retry(this.api.retry(id));
  }

  scrollToRoadmap(): void {
    document.getElementById('roadmap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  openRoadmap(roadmap: Roadmap): void {
    void this.router.navigate(['/applicant/roadmaps', roadmap.id]);
  }
}
