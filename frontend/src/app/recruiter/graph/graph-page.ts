import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { GraphService } from '../../core/api/graph.service';
import { ApiError, Graph } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { EmptyState } from '../../shared/empty-state';
import { JobTabs } from '../jobs/job-tabs';
import { liveJob } from '../jobs/live-job';
import { GraphCanvas } from './graph-canvas';
import { GraphDetails } from './graph-details';
import { GraphLegend } from './graph-legend';

type Filter = 'ALL' | 'SKILL' | 'DOMAIN';

/**
 * Skill knowledge graph (Figma: "Recruiter / Knowledge graph"). The backend builds the graph from completed,
 * up-to-date evaluations; `?ids=a,b` limits it to some candidates. Filtering by skill or domain happens here.
 */
@Component({
  selector: 'app-graph-page',
  imports: [RouterLink, JobTabs, GraphCanvas, GraphDetails, GraphLegend, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Skill knowledge graph</h1>
        <p>{{ job.value()?.title ?? 'Job' }} · {{ candidateCount() }} {{ candidateCount() === 1 ? 'candidate' : 'candidates' }}{{ selectedIds().length ? ' selected' : '' }}</p>
      </div>
      <div class="filters" role="radiogroup" aria-label="Filter">
        <div class="pill-choice">
          <label><input type="radio" name="filter" value="ALL" [checked]="filter() === 'ALL'" (change)="setFilter('ALL')" />All candidates</label>
          <label><input type="radio" name="filter" value="SKILL" [checked]="filter() === 'SKILL'" (change)="setFilter('SKILL')" />Skill</label>
          <label><input type="radio" name="filter" value="DOMAIN" [checked]="filter() === 'DOMAIN'" (change)="setFilter('DOMAIN')" />Domain</label>
        </div>
        @if (filter() !== 'ALL') {
          <label class="visually-hidden" for="focus">{{ filter() === 'SKILL' ? 'Skill' : 'Domain' }}</label>
          <select id="focus" (change)="focus($any($event.target).value)">
            <option value="" [selected]="!focusId()">Choose a {{ filter() === 'SKILL' ? 'skill' : 'domain' }}...</option>
            @for (option of focusOptions(); track option.id) {
              <option [value]="option.id" [selected]="option.id === focusId()">{{ option.label }}</option>
            }
          </select>
        }
      </div>
    </header>

    <app-job-tabs [jobId]="id()" />

    @if (selectedIds().length) {
      <p class="notice" role="status">
        <span class="icon" aria-hidden="true">filter_alt</span>
        Showing {{ selectedIds().length }} selected candidates.
        <a [routerLink]="[]" [queryParams]="{ ids: null }">Show all candidates</a>
      </p>
    }

    @if (error(); as e) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not build the graph</strong><span>{{ e.message }}</span></div>
        <button type="button" class="btn-primary" (click)="load()">Try again</button>
      </div>
    } @else if (graph(); as g) {
      @if (candidateCount() === 0) {
        <app-empty-state icon="share" title="No candidates in the graph yet" message="The graph uses completed, up-to-date evaluations. Upload and evaluate CVs first.">
          <a class="btn btn-primary" [routerLink]="['/recruiter/jobs', id(), 'candidates']">Go to candidates</a>
        </app-empty-state>
      }
      <div class="layout">
        <app-graph-canvas
          [graph]="g"
          [focusId]="focusId() ?? selectedNode()"
          [selectedId]="selectedNode()"
          [ariaLabel]="'Knowledge graph of ' + (job.value()?.title ?? 'the job') + ': ' + g.nodes.length + ' nodes. Details of the selected node are shown next to it.'"
          (nodeSelected)="selectedNode.set($event)"
        />
        <aside class="side">
          <app-graph-details [graph]="g" [nodeId]="selectedNode() ?? focusId()" />
          <app-graph-legend />
        </aside>
      </div>
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Building the graph...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .filters { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .filters select { width: auto; min-width: 200px; min-height: 42px; padding: 0 14px; border-radius: var(--radius-pill); }
    .notice { display: flex; align-items: center; gap: 8px; margin: 0; padding: 12px 14px; border-radius: 14px; background: var(--accent-soft); color: var(--accent); font-size: 13px; font-weight: 600; }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; align-items: start; }
    app-graph-canvas { height: min(760px, calc(100vh - 260px)); min-height: 520px; }
    .side { display: flex; flex-direction: column; gap: 12px; }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
  `,
})
export class GraphPage {
  private readonly api = inject(GraphService);

  /** Route parameter: the job id. */
  readonly id = input.required<string>();
  /** Query parameter: evaluation ids, comma separated. */
  readonly ids = input<string | undefined>();

  readonly job = liveJob();
  readonly graph = signal<Graph | null>(null);
  readonly error = signal<ApiError | null>(null);
  readonly filter = signal<Filter>('ALL');
  readonly focusId = signal<string | null>(null);
  readonly selectedNode = signal<string | null>(null);

  readonly selectedIds = computed(() => (this.ids() ?? '').split(',').map((s) => s.trim()).filter(Boolean));
  readonly candidateCount = computed(() => this.graph()?.nodes.filter((n) => n.type === 'CANDIDATE').length ?? 0);

  readonly focusOptions = computed(() => {
    const type = this.filter() === 'DOMAIN' ? ['DOMAIN'] : ['SKILL', 'QUALIFICATION'];
    return (this.graph()?.nodes ?? [])
      .filter((n) => type.includes(n.type))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.job.watch(id));
    });
    effect(() => {
      this.id();
      this.selectedIds();
      untracked(() => this.load());
    });
    // Related-skill edges are built in the background after the job's requirements; add them when they arrive.
    inject(RealtimeService)
      .on('SKILL_RELATIONS')
      .pipe(
        filter((e) => e.jobId === this.id()),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.refresh());
  }

  /** Loads the graph again without clearing the selection or the filter. */
  private refresh(): void {
    if (!this.graph()) {
      return; // Still loading or failed: the running load or the retry button gets the latest graph.
    }
    this.api.get(this.id(), this.selectedIds()).subscribe({
      next: (graph) => this.graph.set(graph),
      error: () => undefined, // The graph on screen stays; the error interceptor shows the message.
    });
  }

  load(): void {
    this.error.set(null);
    this.graph.set(null);
    this.selectedNode.set(null);
    this.focusId.set(null);
    this.api.get(this.id(), this.selectedIds()).subscribe({
      next: (graph) => this.graph.set(graph),
      error: (error: ApiError) => this.error.set(error),
    });
  }

  setFilter(filter: Filter): void {
    this.filter.set(filter);
    this.focusId.set(null);
    this.selectedNode.set(null);
  }

  focus(id: string): void {
    this.focusId.set(id || null);
    this.selectedNode.set(null);
  }
}
