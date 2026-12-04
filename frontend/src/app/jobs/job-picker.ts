import { ChangeDetectionStrategy, Component, effect, inject, model, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, startWith, switchMap, catchError, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PublicService } from '../core/api/public.service';
import { Job } from '../core/models';
import { EMPLOYMENT_TYPE_LABELS } from '../shared/labels';
import { CompanyLogo } from './company-logo';

const RESULTS = 8;

/** Search open jobs and pick one (two-way `selectedId`). A preselected job stays at the top of the list. */
@Component({
  selector: 'app-job-picker',
  imports: [FormsModule, CompanyLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="visually-hidden" for="job-q">Search open jobs</label>
    <input id="job-q" type="search" [ngModel]="query()" (ngModelChange)="onQuery($event)" placeholder="Search open jobs by title, skill or company" autocomplete="off" />
    @if (jobs(); as list) {
      <div class="options" role="radiogroup" aria-label="Open jobs">
        @for (job of list; track job.id) {
          <label class="option" [class.selected]="selectedId() === job.id">
            <input type="radio" name="job" [value]="job.id" [checked]="selectedId() === job.id" (change)="selectedId.set(job.id)" />
            <app-company-logo [name]="job.company?.name" [logoUrl]="job.company?.logoUrl" [size]="36" />
            <span class="text">
              <strong>{{ job.title }}</strong>
              <small>{{ describe(job) }}</small>
            </span>
            @if (selectedId() === job.id) { <span class="icon check" aria-hidden="true">check_circle</span> }
          </label>
        } @empty {
          <p class="muted">{{ query() ? 'No open job matches. Try other words, or paste a description instead.' : 'No jobs are open right now. Paste a description instead.' }}</p>
        }
      </div>
    } @else {
      <p class="muted" role="status">Loading open jobs...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; }
    input[type='search'] { border-radius: var(--radius-pill); }
    .options { display: flex; flex-direction: column; gap: 8px; max-height: 360px; overflow-y: auto; }
    .option { position: relative; display: flex; align-items: center; gap: 12px; padding: 12px; border: 1px solid var(--line); border-radius: 14px; cursor: pointer; transition: border-color 0.15s; }
    .option:hover { border-color: var(--accent-mid); }
    .option.selected { border-color: var(--accent); background: var(--accent-soft); }
    .option:has(input:focus-visible) { box-shadow: var(--focus-ring); }
    .option input { position: absolute; opacity: 0; pointer-events: none; }
    .text { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
    strong { font-size: 14px; }
    small { color: var(--muted); font-size: 12px; }
    .check { color: var(--accent); }
    p { margin: 0; }
  `,
})
export class JobPicker {
  private readonly api = inject(PublicService);

  readonly selectedId = model<string | null>(null);
  readonly query = signal('');
  readonly jobs = signal<Job[] | null>(null);
  private readonly queries = new Subject<string>();
  private preselected: Job | null = null;

  constructor() {
    this.queries
      .pipe(
        startWith(''),
        debounceTime(250),
        distinctUntilChanged(),
        switchMap((q) => this.api.jobs({ q, size: RESULTS }).pipe(catchError(() => of({ items: [] as Job[] })))),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        const items = page.items;
        const pre = this.preselected;
        this.jobs.set(pre && !items.some((j) => j.id === pre.id) ? [pre, ...items] : items);
      });

    // A job chosen elsewhere (for example ?jobId=) is loaded so it can be shown even if it is not in the results.
    effect(() => {
      const id = this.selectedId();
      if (id && !untracked(() => this.jobs())?.some((j) => j.id === id)) {
        untracked(() =>
          this.api.job(id).subscribe({
            next: (job) => {
              this.preselected = job;
              this.jobs.update((list) => (list?.some((j) => j.id === job.id) ? list : [job, ...(list ?? [])]));
            },
            error: () => undefined,
          }),
        );
      }
    });
  }

  onQuery(q: string): void {
    this.query.set(q);
    this.queries.next(q.trim());
  }

  describe(job: Job): string {
    return [job.company?.name, job.location, job.employmentType ? EMPLOYMENT_TYPE_LABELS[job.employmentType] : null]
      .filter(Boolean)
      .join(' · ');
  }
}
