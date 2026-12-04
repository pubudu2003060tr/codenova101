import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Company } from '../core/models';
import { CompanyLogo } from './company-logo';

/** A company with its open roles, linking to its page. */
@Component({
  selector: 'app-company-tile',
  imports: [RouterLink, CompanyLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = company();
    <a [routerLink]="['/companies', c.id]">
      <app-company-logo [name]="c.name" [logoUrl]="c.logoUrl" [size]="48" />
      <span class="text">
        <strong>{{ c.name }}</strong>
        <small>{{ meta() }}</small>
      </span>
      <span class="count">{{ c.openJobs ?? 0 }} open {{ c.openJobs === 1 ? 'role' : 'roles' }}</span>
    </a>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    a {
      display: flex;
      align-items: center;
      gap: 14px;
      height: 100%;
      padding: 16px;
      border: 1px solid transparent;
      border-radius: var(--radius-card);
      background: var(--white);
      color: inherit;
      text-decoration: none;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    a:hover { color: inherit; border-color: var(--accent-mid); box-shadow: 0 8px 24px rgb(74 102 232 / 0.08); }
    .text { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
    strong { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    small { color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .count { flex-shrink: 0; padding: 4px 10px; border-radius: var(--radius-pill); background: var(--accent-soft); color: var(--accent); font-size: 12px; font-weight: 600; }
  `,
})
export class CompanyTile {
  readonly company = input.required<Company>();
  readonly meta = computed(() => [this.company().industry, this.company().location].filter(Boolean).join(' · '));
}
