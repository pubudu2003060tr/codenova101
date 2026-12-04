import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnalysisService } from '../../core/api/analysis.service';
import { RoadmapService } from '../../core/api/roadmap.service';
import { AuthService } from '../../core/auth.service';
import { liveList } from '../../core/live-resource';
import { EmptyState } from '../../shared/empty-state';
import { AnalysisRow } from '../analyses/analysis-row';

interface Banner {
  title: string;
  text: string;
  link: string | unknown[];
  action: string;
}

const RECENT_COUNT = 3;

/** Applicant dashboard (Figma: "Applicant / Dashboard"): welcome, a banner for the next step and recent analyses. */
@Component({
  selector: 'app-overview-page',
  imports: [RouterLink, AnalysisRow, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Welcome {{ name() }}!</h1>
        <p>Track your skills and growth journey</p>
      </div>
    </header>

    @let b = banner();
    <a class="banner" [routerLink]="b.link">
      <img src="images/banner-illustration.svg" alt="" width="1120" height="232" />
      <span class="banner-text">
        <strong>{{ b.title }}</strong>
        <span>{{ b.text }}</span>
        <span class="banner-action">{{ b.action }} <span class="icon" aria-hidden="true">arrow_forward</span></span>
      </span>
    </a>

    <section class="recent" aria-labelledby="recent-title">
      <div class="section-head">
        <h2 id="recent-title">Recent analyses</h2>
        @if ((analyses.items()?.length ?? 0) > recentCount) {
          <a routerLink="/applicant/analyses">View all</a>
        }
      </div>
      @if (analyses.items(); as items) {
        @for (analysis of recent(); track analysis.id) {
          <app-analysis-row [analysis]="analysis" />
        } @empty {
          <app-empty-state icon="bar_chart" title="No analyses yet" message="Compare your CV with a job to see what you have and what is missing.">
            <a class="btn btn-primary" routerLink="/applicant/analyses/new">Start an analysis</a>
          </app-empty-state>
        }
      } @else if (analyses.loadError(); as error) {
        <p class="form-error" role="alert">{{ error.message }}</p>
      } @else {
        <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading...</p>
      }
    </section>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .banner {
      position: relative;
      display: flex;
      align-items: center;
      min-height: 232px;
      overflow: hidden;
      border-radius: var(--radius-xl);
      background: var(--accent);
      color: var(--white);
      text-decoration: none;
    }
    .banner:hover { color: var(--white); }
    .banner img { position: absolute; top: 0; left: 16px; height: 100%; width: auto; max-width: none; pointer-events: none; }
    .banner-text { position: relative; display: flex; flex-direction: column; gap: 12px; padding: 40px 48px; max-width: 520px; }
    .banner-text strong { font-size: 28px; font-weight: 600; line-height: 1.2; }
    .banner-text > span { font-size: 16px; }
    .banner-action { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
    .banner:hover .banner-action .icon { transform: translateX(3px); }
    .banner-action .icon { transition: transform 0.15s; }
    .recent { display: flex; flex-direction: column; gap: 12px; }
    .section-head { display: flex; align-items: baseline; justify-content: space-between; }
    .section-head h2 { margin: 0; }
    @media (max-width: 900px) { .banner img { opacity: 0.25; } }
  `,
})
export class OverviewPage {
  private readonly analysisApi = inject(AnalysisService);
  private readonly roadmapApi = inject(RoadmapService);
  private readonly auth = inject(AuthService);

  readonly recentCount = RECENT_COUNT;
  readonly name = computed(() => this.auth.user()?.name ?? '');

  readonly analyses = liveList('ANALYSIS', () => this.analysisApi.list(10), (id) => this.analysisApi.get(id));
  private readonly roadmaps = liveList('ROADMAP', () => this.roadmapApi.list(5), (id) => this.roadmapApi.get(id));

  readonly recent = computed(() => (this.analyses.items() ?? []).slice(0, RECENT_COUNT));

  /** The most useful next step: the latest roadmap, else the latest analysis, else a first analysis. */
  readonly banner = computed<Banner>(() => {
    const roadmap = this.roadmaps.items()?.find((r) => r.status === 'COMPLETED');
    if (roadmap) {
      const next = roadmap.milestones[0];
      return {
        title: `Your ${roadmap.weeks}-week roadmap is ready`,
        text: next ? `Next milestone: ${next.title}` : (roadmap.jobTitle ?? ''),
        link: ['/applicant/roadmaps', roadmap.id],
        action: 'Open roadmap',
      };
    }
    const analysis = this.analyses.items()?.find((a) => a.status === 'COMPLETED' && a.score);
    if (analysis?.score) {
      return {
        title: `You cover ${analysis.score.coverage}% of ${analysis.job.title ?? 'the job'}`,
        text: 'Generate a roadmap to close the gaps in your own timeframe.',
        link: ['/applicant/analyses', analysis.id],
        action: 'See the gaps',
      };
    }
    return {
      title: 'Find out how ready you are',
      text: 'Upload your CV and compare it with any job description.',
      link: '/applicant/analyses/new',
      action: 'Start an analysis',
    };
  });
}
