import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnalysisService } from '../../core/api/analysis.service';
import { liveList } from '../../core/live-resource';
import { Analysis } from '../../core/models';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { EmptyState } from '../../shared/empty-state';
import { AnalysisRow } from './analysis-row';

/** History of gap analyses, newest first. */
@Component({
  selector: 'app-analyses-page',
  imports: [RouterLink, AnalysisRow, EmptyState, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Analyses</h1>
        <p>Every comparison of one of your CVs with a job.</p>
      </div>
      <a class="btn btn-primary" routerLink="/applicant/analyses/new">New analysis</a>
    </header>

    @if (analyses.loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load your analyses</strong><span>{{ error.message }}</span></div>
        <button type="button" class="btn-primary" (click)="analyses.reload()">Try again</button>
      </div>
    } @else if (analyses.items(); as items) {
      <div class="list">
        @for (analysis of items; track analysis.id) {
          <app-analysis-row [analysis]="analysis">
            <button type="button" class="btn-ghost btn-icon" (click)="toDelete.set(analysis)" aria-label="Delete analysis" title="Delete">
              <span class="icon" aria-hidden="true">delete</span>
            </button>
          </app-analysis-row>
        } @empty {
          <app-empty-state icon="bar_chart" title="No analyses yet" message="Compare your CV with a job to see what you have and what is missing.">
            <a class="btn btn-primary" routerLink="/applicant/analyses/new">Start an analysis</a>
          </app-empty-state>
        }
        @if (analyses.hasMore()) {
          <button type="button" class="btn-ghost load-more" (click)="analyses.loadMore()" [disabled]="analyses.loadingMore()">
            {{ analyses.loadingMore() ? 'Loading...' : 'Load more' }}
          </button>
        }
      </div>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading analyses...</p>
    }

    <app-confirm-dialog
      [open]="toDelete() !== null"
      title="Delete this analysis?"
      message="The analysis is removed from your history. This cannot be undone."
      confirmLabel="Delete"
      [danger]="true"
      [busy]="deleting()"
      (confirmed)="confirmDelete()"
      (cancelled)="toDelete.set(null)"
    />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .list { display: flex; flex-direction: column; gap: 12px; }
    .load-more { align-self: center; }
    .btn-icon { width: 40px; min-height: 40px; padding: 0; }
  `,
})
export class AnalysesPage {
  private readonly api = inject(AnalysisService);

  readonly analyses = liveList('ANALYSIS', (page) => this.api.list(20, page), (id) => this.api.get(id));
  readonly toDelete = signal<Analysis | null>(null);
  readonly deleting = signal(false);

  confirmDelete(): void {
    const analysis = this.toDelete();
    if (!analysis || this.deleting()) {
      return;
    }
    this.deleting.set(true);
    this.api.delete(analysis.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.toDelete.set(null);
        this.analyses.remove(analysis.id);
      },
      error: () => {
        this.deleting.set(false);
        this.toDelete.set(null);
      },
    });
  }
}
