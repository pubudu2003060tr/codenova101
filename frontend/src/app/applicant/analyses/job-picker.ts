import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, model, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Subscription, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { PublicJobService } from '../../core/api/public-job.service';
import { ApiError, Job, Page } from '../../core/models';

const PAGE_SIZE = 10;

/**
 * Step 2 of a new analysis when the target is a published job: search the open jobs and pick one. A job chosen
 * through `?jobId=` is loaded and shown; if it is no longer open the search is shown with a message.
 */
@Component({
  selector: 'app-job-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (selectedId()) {
      @if (selected(); as job) {
        <div class="selected-job">
          <div>
            <strong>{{ job.title }}</strong>
            <p class="muted">{{ subtitle(job) }}</p>
            @if (job.requiredSkills.length) {
              <p class="muted">Skills: {{ job.requiredSkills.join(' · ') }}</p>
            }
          </div>
          <button type="button" class="btn-ghost" (click)="clear()">Change job</button>
        </div>
      } @else {
        <p class="muted" role="status">Loading the job...</p>
      }
    }

    @if (!selectedId()) {
      @if (selectedError(); as error) {
        <p class="form-error" role="alert">{{ error }}</p>
      }
      <div class="field">
        <label for="job-search">Search open jobs</label>
        <input
          id="job-search"
          type="search"
          placeholder="Title, company or skill, for example Java"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </div>

      @if (searchError(); as error) {
        <p class="form-error" role="alert">{{ error.message }}</p>
      } @else if (results(); as jobs) {
        <div class="options" role="radiogroup" aria-label="Open jobs">
          @for (job of jobs; track job.id) {
            <label class="option">
              <input type="radio" name="job" [value]="job.id" [attr.aria-label]="job.title" (change)="pick(job)" />
              <strong>{{ job.title }}</strong>
              <span class="muted">{{ subtitle(job) }}</span>
            </label>
          } @empty {
            <p class="muted">No open jobs match. Try other words, or paste a description instead.</p>
          }
          @if (jobs.length < total()) {
            <button type="button" class="btn-ghost load-more" (click)="loadMore()" [disabled]="loadingMore()">
              {{ loadingMore() ? 'Loading...' : 'Load more' }}
            </button>
          }
        </div>
      } @else {
        <p class="muted" role="status">Loading open jobs...</p>
      }
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .selected-job {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;
      padding: 14px; border-radius: 12px; background: var(--accent-soft);
    }
    .selected-job p { margin: 4px 0 0; font-size: 13px; }
    .options { display: flex; flex-direction: column; gap: 8px; max-height: 360px; overflow-y: auto; }
    .option {
      position: relative; display: flex; flex-direction: column; gap: 2px;
      padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; cursor: pointer;
    }
    .option:hover { border-color: var(--accent-mid); }
    .option:has(input:focus-visible) { box-shadow: var(--focus-ring); }
    .option span { font-size: 13px; }
    .option input { position: absolute; opacity: 0; pointer-events: none; }
    .load-more { align-self: center; }
  `,
})
export class JobPicker {
  private readonly api = inject(PublicJobService);
  private readonly destroyRef = inject(DestroyRef);

  /** The chosen job id (two-way bound). */
  readonly selectedId = model<string | null>(null);

  readonly selected = signal<Job | null>(null);
  readonly selectedError = signal<string | null>(null);
  readonly query = signal('');
  readonly results = signal<Job[] | null>(null);
  readonly total = signal(0);
  readonly searchError = signal<ApiError | null>(null);
  readonly loadingMore = signal(false);
  private page = 0;
  private more?: Subscription;

  constructor() {
    // Search as the user types; the newest search wins.
    toObservable(this.query)
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        tap(() => {
          this.more?.unsubscribe();
          this.loadingMore.set(false);
          this.searchError.set(null);
        }),
        switchMap((q) => this.api.search(q, 0, PAGE_SIZE).pipe(catchError((error: ApiError) => of(error)))),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        if ('items' in result) {
          this.page = 0;
          this.results.set(result.items);
          this.total.set(result.total);
        } else {
          this.searchError.set(result);
        }
      });

    // Load the chosen job, for example one preselected with ?jobId=.
    effect(() => {
      const id = this.selectedId();
      untracked(() => {
        if (!id) {
          this.selected.set(null);
        } else if (this.selected()?.id !== id) {
          this.selected.set(null);
          this.selectedError.set(null);
          this.api.get(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: (job) => {
              if (this.selectedId() === job.id) {
                this.selected.set(job);
              }
            },
            error: (error: ApiError) => {
              // Drop the id so the analysis cannot be started against a job that cannot be used.
              this.selectedError.set(
                error.code === 'NOT_FOUND' ? 'This job is no longer open. Choose another job below.' : error.message,
              );
              this.selectedId.set(null);
            },
          });
        }
      });
    });
  }

  pick(job: Job): void {
    this.selectedError.set(null);
    this.selected.set(job);
    this.selectedId.set(job.id);
  }

  clear(): void {
    this.selectedError.set(null);
    this.selectedId.set(null);
  }

  loadMore(): void {
    if (this.loadingMore()) {
      return;
    }
    this.loadingMore.set(true);
    this.more = this.api.search(this.query(), this.page + 1, PAGE_SIZE).subscribe({
      next: (result: Page<Job>) => {
        this.page++;
        const known = new Set((this.results() ?? []).map((job) => job.id));
        this.results.update((jobs) => [...(jobs ?? []), ...result.items.filter((job) => !known.has(job.id))]);
        this.total.set(result.total);
        this.loadingMore.set(false);
      },
      error: () => this.loadingMore.set(false),
    });
  }

  subtitle(job: Job): string {
    return [job.company?.name, job.location].filter(Boolean).join(' · ');
  }
}
