import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EvaluationService } from '../../core/api/evaluation.service';
import { ApiError, CandidateSearchResponse } from '../../core/models';

const MIN_QUERY = 3;
const MAX_QUERY = 300;

/**
 * Ask about the job's evaluated candidates in plain language. The AI only turns the question into filters; code
 * finds the candidates, and each result shows the reasons it matched.
 */
@Component({
  selector: 'app-candidate-search',
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="search" role="search" (ngSubmit)="search()">
      <span class="icon" aria-hidden="true">manage_search</span>
      <label class="visually-hidden" for="candidate-q">Search candidates</label>
      <input id="candidate-q" type="search" name="q" [(ngModel)]="query" [maxlength]="maxQuery" placeholder="Ask, for example: who has cloud experience and led a team?" autocomplete="off" [disabled]="busy()" />
      <button type="submit" class="btn-primary" [disabled]="busy() || query.trim().length < minQuery">{{ busy() ? 'Searching...' : 'Search' }}</button>
    </form>

    @if (busy()) {
      <p class="status status-processing" role="status"><span class="spinner" aria-hidden="true"></span>Reading your question and searching the CVs. This can take up to 30 seconds.</p>
    } @else if (error(); as message) {
      <p class="form-error" role="alert">{{ message }}</p>
    } @else if (result(); as r) {
      <div class="results" aria-live="polite">
        <div class="results-head">
          <strong>{{ r.results.length ? r.results.length + (r.results.length === 1 ? ' candidate matches' : ' candidates match') : 'No candidates match' }}</strong>
          @if (r.keywordFallback) {
            <span class="note">Keyword search used: the AI could not read the question.</span>
          } @else if (filterText(r); as f) {
            <span class="note">Looked for {{ f }}</span>
          }
          <button type="button" class="btn-ghost" (click)="clear()">Clear</button>
        </div>
        @for (item of r.results; track item.evaluationId) {
          <a class="result" [routerLink]="['/recruiter/jobs', jobId(), 'candidates', item.evaluationId]">
            <span class="name">{{ item.name }}</span>
            @if (item.coverage !== null) { <span class="coverage">{{ item.coverage }}%</span> }
            <span class="reasons">
              @for (reason of item.matchedOn; track $index) { <span class="reason">{{ reason }}</span> }
            </span>
          </a>
        }
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; padding: 16px; border-radius: var(--radius-card); background: var(--white); }
    .search { flex-direction: row; align-items: center; gap: 8px; padding: 4px 4px 4px 14px; border: 1px solid var(--line); border-radius: var(--radius-pill); }
    .search:focus-within { border-color: var(--accent); box-shadow: var(--focus-ring); }
    .search > .icon { color: var(--accent); }
    .search input { flex: 1; min-height: 40px; padding: 0 4px; border: 0; box-shadow: none; background: transparent; }
    .search input:focus { box-shadow: none; }
    .results { display: flex; flex-direction: column; gap: 8px; }
    .results-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 14px; }
    .note { color: var(--muted); font-size: 12px; }
    .results-head .btn-ghost { margin-left: auto; min-height: 32px; }
    .result { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 14px; border: 1px solid var(--line); border-radius: 14px; color: inherit; text-decoration: none; }
    .result:hover { border-color: var(--accent-mid); color: inherit; }
    .name { font-weight: 600; }
    .coverage { padding: 2px 8px; border-radius: var(--radius-pill); background: var(--accent); color: var(--white); font-size: 12px; font-weight: 700; }
    .reasons { display: flex; flex-wrap: wrap; gap: 6px; flex-basis: 100%; }
    .reason { padding: 3px 10px; border-radius: var(--radius-pill); background: var(--accent-soft); color: var(--accent); font-size: 12px; font-weight: 600; }
  `,
})
export class CandidateSearch {
  private readonly api = inject(EvaluationService);

  readonly jobId = input.required<string>();
  readonly minQuery = MIN_QUERY;
  readonly maxQuery = MAX_QUERY;

  query = '';
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly result = signal<CandidateSearchResponse | null>(null);

  search(): void {
    const q = this.query.trim();
    if (q.length < MIN_QUERY || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.api.search(this.jobId(), q).subscribe({
      next: (result) => {
        this.busy.set(false);
        this.result.set(result);
      },
      error: (error: ApiError) => {
        this.busy.set(false);
        this.error.set(error.message);
      },
    });
  }

  clear(): void {
    this.query = '';
    this.result.set(null);
    this.error.set(null);
  }

  /** "AWS, Azure · Cloud · at least 3 years". */
  filterText(r: CandidateSearchResponse): string {
    const f = r.filters;
    if (!f) {
      return '';
    }
    return [
      [...f.skills, ...f.keywords.map((k) => `"${k}"`)].join(', '),
      f.domains.join(', '),
      f.minExperienceYears ? `at least ${f.minExperienceYears} years` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }
}
