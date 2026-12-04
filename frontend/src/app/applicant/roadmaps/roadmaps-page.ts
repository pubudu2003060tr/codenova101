import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RoadmapService } from '../../core/api/roadmap.service';
import { liveList } from '../../core/live-resource';
import { TaskStatusChip } from '../../shared/chip';
import { EmptyState } from '../../shared/empty-state';
import { ListRow } from '../../shared/list-row';

/** History of learning roadmaps, newest first. */
@Component({
  selector: 'app-roadmaps-page',
  imports: [DatePipe, RouterLink, ListRow, TaskStatusChip, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Roadmaps</h1>
        <p>Week-by-week plans to close the gaps found in your analyses.</p>
      </div>
    </header>

    @if (roadmaps.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load your roadmaps</strong><span>{{ error.message }}</span></div>
        <button type="button" class="btn-primary" (click)="roadmaps.reload()">Try again</button>
      </div>
    } @else if (roadmaps.items(); as items) {
      <div class="list">
        @for (roadmap of items; track roadmap.id) {
          <app-list-row
            icon="map"
            [title]="roadmap.weeks + '-week roadmap' + (roadmap.jobTitle ? ' · ' + roadmap.jobTitle : '')"
            [subtitle]="'Created ' + (roadmap.createdAt | date: 'd MMM y') + (roadmap.hoursPerWeek ? ' · ' + roadmap.hoursPerWeek + ' hours per week' : '')"
            [link]="['/applicant/roadmaps', roadmap.id]"
          >
            <app-task-status-chip [status]="roadmap.status" />
          </app-list-row>
        } @empty {
          <app-empty-state icon="map" title="No roadmaps yet" message="Open a completed analysis and choose a timeframe to generate one.">
            <a class="btn btn-primary" routerLink="/applicant/analyses">Go to analyses</a>
          </app-empty-state>
        }
        @if (roadmaps.hasMore()) {
          <button type="button" class="btn-ghost load-more" (click)="roadmaps.loadMore()" [disabled]="roadmaps.loadingMore()">
            {{ roadmaps.loadingMore() ? 'Loading...' : 'Load more' }}
          </button>
        }
      </div>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading roadmaps...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .list { display: flex; flex-direction: column; gap: 12px; }
    .load-more { align-self: center; }
  `,
})
export class RoadmapsPage {
  private readonly api = inject(RoadmapService);
  readonly roadmaps = liveList('ROADMAP', (page) => this.api.list(20, page), (id) => this.api.get(id));
}
