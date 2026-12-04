import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription, catchError, of } from 'rxjs';
import { PublicService } from '../core/api/public.service';
import { ApiError, Company, EmploymentType, Job } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { EMPLOYMENT_TYPE_LABELS } from '../shared/labels';
import { JobCard } from './job-card';

const PAGE_SIZE = 12;

/**
 * Search and filter open jobs. The search lives in the URL query (`q`, `companyId`, `category`, `location`,
 * `employmentType`) so results can be shared and the back button works. Used by the public and applicant job pages.
 */
@Component({
  selector: 'app-job-browser',
  imports: [FormsModule, RouterLink, JobCard, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="search" role="search" (ngSubmit)="search()">
      <span class="icon" aria-hidden="true">search</span>
      <label class="visually-hidden" for="q">Search jobs</label>
      <input id="q" type="search" name="q" [(ngModel)]="draft.q" placeholder="Search job title, skill or company" autocomplete="off" />
      <button type="submit" class="btn-primary">Search</button>
    </form>

    <div class="filters" aria-label="Filters">
      <label class="visually-hidden" for="companyId">Company</label>
      <select id="companyId" name="companyId" [(ngModel)]="draft.companyId" (ngModelChange)="search()">
        <option value="">All companies</option>
        @for (c of companies(); track c.id) {
          <option [value]="c.id">{{ c.name }}</option>
        }
      </select>
      <label class="visually-hidden" for="category">Category</label>
      <input id="category" type="text" name="category" [(ngModel)]="draft.category" (keydown.enter)="search()" (blur)="searchIfChanged()" placeholder="Category" />
      <label class="visually-hidden" for="location">Location</label>
      <input id="location" type="text" name="location" [(ngModel)]="draft.location" (keydown.enter)="search()" (blur)="searchIfChanged()" placeholder="Location" />
      <label class="visually-hidden" for="employmentType">Employment type</label>
      <select id="employmentType" name="employmentType" [(ngModel)]="draft.employmentType" (ngModelChange)="search()">
        <option value="">Any type</option>
        @for (type of employmentTypes; track type) {
          <option [value]="type">{{ employmentLabels[type] }}</option>
        }
      </select>
      @if (hasFilters()) {
        <button type="button" class="btn-ghost" (click)="clear()">Clear</button>
      }
    </div>

    <div class="results-head">
      <h2>{{ hasFilters() ? 'Results' : heading() }}</h2>
      @if (total() !== null) {
        <span class="muted">{{ total() }} open {{ total() === 1 ? 'job' : 'jobs' }}</span>
      }
    </div>

    @if (error(); as e) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load jobs</strong><span>{{ e.message }}</span></div>
        <button type="button" class="btn-primary" (click)="load(true)">Try again</button>
      </div>
    } @else if (jobs(); as list) {
      @if (list.length) {
        <div class="grid">
          @for (job of list; track job.id) {
            <app-job-card [job]="job" [link]="[basePath(), job.id]" />
          }
        </div>
        @if (list.length < (total() ?? 0)) {
          <button type="button" class="more" (click)="loadMore()" [disabled]="loading()">{{ loading() ? 'Loading...' : 'Show more jobs' }}</button>
        }
      } @else if (hasFilters()) {
        <app-empty-state icon="search_off" title="No jobs match your search" message="Try fewer words, another location, or clear the filters.">
          <button type="button" class="btn-primary" (click)="clear()">Clear search</button>
        </app-empty-state>
      } @else {
        <app-empty-state icon="work_history" title="No open jobs right now" message="New roles appear here as soon as companies publish them. Meanwhile, you can check your CV against any job description you have.">
          <a class="btn btn-primary" [routerLink]="analyseLink()">Analyse my CV</a>
        </app-empty-state>
      }
    } @else {
      <div class="grid" aria-hidden="true">
        @for (i of skeleton; track i) { <div class="skeleton"></div> }
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    .search {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      padding: 6px 6px 6px 18px;
      border: 1px solid var(--line);
      border-radius: var(--radius-pill);
      background: var(--white);
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .search:focus-within { border-color: var(--accent); box-shadow: var(--focus-ring); }
    .search > .icon { color: var(--muted); }
    .search input { flex: 1; min-height: 40px; padding: 0 4px; border: 0; background: transparent; box-shadow: none; }
    .search input:focus { box-shadow: none; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px; }
    .filters select, .filters input { width: auto; min-width: 160px; flex: 1 1 160px; max-width: 240px; min-height: 42px; padding: 0 16px; border-radius: var(--radius-pill); }
    .results-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-top: 8px; }
    .results-head h2 { margin: 0; font-size: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
    .more { align-self: center; }
    .skeleton { height: 190px; border-radius: var(--radius-card); background: linear-gradient(90deg, var(--white) 0%, #f0f1f5 50%, var(--white) 100%); background-size: 200% 100%; animation: shimmer 1.2s infinite linear; }
    @keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
    @media (prefers-reduced-motion: reduce) { .skeleton { animation: none; } }
  `,
})
export class JobBrowser {
  private readonly api = inject(PublicService);
  private readonly router = inject(Router);

  /** Where a job opens: `/jobs` on the public site, `/applicant/jobs` in the dashboard. */
  readonly basePath = input('/jobs');
  readonly heading = input('Recent jobs');
  /** Current query parameters (bound by the page from the route). */
  readonly q = input<string | undefined>();
  readonly companyId = input<string | undefined>();
  readonly category = input<string | undefined>();
  readonly location = input<string | undefined>();
  readonly employmentType = input<string | undefined>();

  readonly employmentTypes = Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[];
  readonly employmentLabels = EMPLOYMENT_TYPE_LABELS;
  readonly skeleton = [1, 2, 3, 4, 5, 6];

  /** The form values; applied to the URL on search. */
  draft = { q: '', companyId: '', category: '', location: '', employmentType: '' };

  readonly jobs = signal<Job[] | null>(null);
  readonly total = signal<number | null>(null);
  readonly loading = signal(false);
  readonly error = signal<ApiError | null>(null);
  private page = 0;
  private request?: Subscription;

  readonly companies = toSignal(this.api.companies().pipe(catchError(() => of<Company[]>([]))), { initialValue: [] });

  private readonly filters = computed(() => ({
    q: this.q() ?? '',
    companyId: this.companyId() ?? '',
    category: this.category() ?? '',
    location: this.location() ?? '',
    employmentType: isEmploymentType(this.employmentType()) ? this.employmentType()! : '',
  }));
  readonly hasFilters = computed(() => Object.values(this.filters()).some(Boolean));
  readonly analyseLink = computed(() => (this.basePath().startsWith('/applicant') ? '/applicant/analyses/new' : '/applicant/register'));

  constructor() {
    effect(() => {
      const filters = this.filters();
      untracked(() => {
        this.draft = { ...filters };
        this.load(true);
      });
    });
  }

  search(): void {
    const d = this.draft;
    void this.router.navigate([], {
      queryParams: {
        q: d.q.trim() || null,
        companyId: d.companyId || null,
        category: d.category.trim() || null,
        location: d.location.trim() || null,
        employmentType: d.employmentType || null,
      },
    });
  }

  /** Text filters search when the field loses focus with a new value. */
  searchIfChanged(): void {
    const f = this.filters();
    if (this.draft.category.trim() !== f.category || this.draft.location.trim() !== f.location) {
      this.search();
    }
  }

  clear(): void {
    this.draft = { q: '', companyId: '', category: '', location: '', employmentType: '' };
    this.search();
  }

  loadMore(): void {
    this.page++;
    this.load(false);
  }

  load(reset: boolean): void {
    if (reset) {
      this.page = 0;
      this.jobs.set(null);
      this.total.set(null);
    }
    this.error.set(null);
    this.loading.set(true);
    const f = this.filters();
    // A newer search wins: a page still loading for the old filters must not be added to the new list.
    this.request?.unsubscribe();
    this.request = this.api
      .jobs({
        q: f.q,
        companyId: f.companyId,
        category: f.category,
        location: f.location,
        employmentType: (f.employmentType || undefined) as EmploymentType | undefined,
        page: this.page,
        size: PAGE_SIZE,
      })
      .subscribe({
        next: (page) => {
          this.loading.set(false);
          this.jobs.update((list) => (reset ? page.items : [...(list ?? []), ...page.items]));
          this.total.set(page.total);
        },
        error: (error: ApiError) => {
          this.loading.set(false);
          this.error.set(error);
        },
      });
  }
}

function isEmploymentType(value: string | undefined): value is EmploymentType {
  return !!value && value in EMPLOYMENT_TYPE_LABELS;
}
