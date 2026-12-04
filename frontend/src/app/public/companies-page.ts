import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PublicService } from '../core/api/public.service';
import { ApiError, Company } from '../core/models';
import { CompanyTile } from '../jobs/company-tile';
import { EmptyState } from '../shared/empty-state';

/** `/companies`: every company, those with open jobs first, with a quick name filter. */
@Component({
  selector: 'app-companies-page',
  imports: [FormsModule, RouterLink, CompanyTile, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="intro">
      <div>
        <h1>Companies</h1>
        <p>Teams hiring on codenova. Open a company to see its roles.</p>
      </div>
      @if (companies()?.length) {
        <label class="visually-hidden" for="filter">Filter companies</label>
        <input id="filter" type="search" [ngModel]="filter()" (ngModelChange)="filter.set($event)" placeholder="Filter by name, industry or location" />
      }
    </header>

    @if (error(); as e) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load companies</strong><span>{{ e.message }}</span></div>
        <button type="button" class="btn-primary" (click)="load()">Try again</button>
      </div>
    } @else if (companies(); as list) {
      @if (shown().length) {
        <div class="grid">
          @for (c of shown(); track c.id) { <app-company-tile [company]="c" /> }
        </div>
      } @else if (list.length) {
        <app-empty-state icon="search_off" title="No company matches" message="Try another name." />
      } @else {
        <app-empty-state icon="apartment" title="No companies yet" message="Companies appear here once they create a profile. Are you hiring?">
          <a class="btn btn-primary" routerLink="/recruiter/register">Create a company</a>
        </app-empty-state>
      }
    } @else {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading companies...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 24px; }
    .intro { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .intro h1 { margin: 0 0 6px; font-size: clamp(30px, 4vw, 40px); letter-spacing: -0.01em; }
    .intro p { margin: 0; color: var(--muted); font-size: 16px; }
    .intro input { width: min(360px, 100%); border-radius: var(--radius-pill); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
  `,
})
export class CompaniesPage {
  private readonly api = inject(PublicService);

  readonly companies = signal<Company[] | null>(null);
  readonly error = signal<ApiError | null>(null);
  readonly filter = signal('');

  readonly shown = computed(() => {
    const term = this.filter().trim().toLowerCase();
    const list = this.companies() ?? [];
    return term
      ? list.filter((c) => [c.name, c.industry, c.location].some((v) => v?.toLowerCase().includes(term)))
      : list;
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.error.set(null);
    this.api.companies().subscribe({
      next: (list) => this.companies.set(list),
      error: (error: ApiError) => this.error.set(error),
    });
  }
}
