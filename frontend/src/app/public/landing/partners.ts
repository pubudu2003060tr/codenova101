import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Company } from '../../core/models';
import { CompanyLogo } from '../../jobs/company-logo';
import { Marquee } from '../../shared/marquee';

/** Industries shown until the first companies join, so the band never looks empty. */
const INDUSTRIES = [
  { icon: 'code', name: 'Software' },
  { icon: 'account_balance', name: 'Banking & fintech' },
  { icon: 'cell_tower', name: 'Telecom' },
  { icon: 'local_hospital', name: 'Healthcare' },
  { icon: 'storefront', name: 'Retail' },
  { icon: 'local_shipping', name: 'Logistics' },
  { icon: 'school', name: 'Education' },
  { icon: 'travel_explore', name: 'Travel' },
];

/**
 * Hiring partners: the companies on codenova, scrolling in two rows (the second in reverse). Each links to its
 * company page. With no companies yet it shows the industries the platform is built for.
 */
@Component({
  selector: 'app-partners',
  imports: [RouterLink, Marquee, CompanyLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <span class="eyebrow">Our partners</span>
      <h2 id="partners-title">{{ companies().length ? 'Companies hiring on codenova' : 'Built for hiring teams in every industry' }}</h2>
      <p>{{ companies().length ? 'Open their page to see who they are and every role they have open.' : 'Companies are joining now. Yours can be one of the first.' }}</p>
    </div>

    <div class="band">
      @if (companies().length) {
        @for (row of rows(); track $index; let odd = $odd) {
          <app-marquee pauseOnHover [reverse]="odd" duration="45s">
            <ng-template>
              @for (company of row; track company.id) {
                <a class="partner" [routerLink]="['/companies', company.id]">
                  <app-company-logo [name]="company.name" [logoUrl]="company.logoUrl" [size]="40" />
                  <span class="text">
                    <strong>{{ company.name }}</strong>
                    <small>{{ company.openJobs ? company.openJobs + (company.openJobs === 1 ? ' open role' : ' open roles') : (company.industry || 'Hiring soon') }}</small>
                  </span>
                </a>
              }
            </ng-template>
          </app-marquee>
        }
      } @else {
        <app-marquee pauseOnHover duration="35s">
          <ng-template>
            @for (industry of industries; track industry.name) {
              <span class="partner industry">
                <span class="icon" aria-hidden="true">{{ industry.icon }}</span>
                <strong>{{ industry.name }}</strong>
              </span>
            }
          </ng-template>
        </app-marquee>
        <a class="btn btn-primary join" routerLink="/recruiter/register">Become a hiring partner</a>
      }
      <div class="fade left" aria-hidden="true"></div>
      <div class="fade right" aria-hidden="true"></div>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 24px; }
    .head { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
    .eyebrow { color: var(--accent); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
    h2 { margin: 0; font-size: clamp(26px, 3vw, 32px); letter-spacing: -0.01em; }
    .head p { margin: 0; color: var(--muted); }
    .band { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 0; border-radius: var(--radius-xl); background: var(--white); overflow: hidden; }
    app-marquee { width: 100%; }
    .partner { display: flex; align-items: center; gap: 12px; min-width: 220px; padding: 12px 18px; border: 1px solid var(--line); border-radius: 18px; background: var(--white); color: var(--ink); text-decoration: none; transition: border-color 0.15s, transform 0.15s; }
    a.partner:hover { border-color: var(--accent-mid); color: var(--ink); transform: translateY(-2px); }
    .text { display: flex; flex-direction: column; min-width: 0; }
    strong { font-size: 14px; font-weight: 600; white-space: nowrap; }
    small { color: var(--muted); font-size: 12px; white-space: nowrap; }
    .industry { min-width: 0; padding: 12px 20px; border-radius: var(--radius-pill); background: var(--canvas); border-color: transparent; }
    .industry .icon { color: var(--accent); }
    .join { margin: 8px 0 4px; }
    .fade { position: absolute; top: 0; bottom: 0; width: 120px; pointer-events: none; }
    .fade.left { left: 0; background: linear-gradient(to right, var(--white), transparent); }
    .fade.right { right: 0; background: linear-gradient(to left, var(--white), transparent); }
    @media (max-width: 640px) { .fade { width: 48px; } }
  `,
})
export class Partners {
  readonly companies = input<Company[]>([]);
  readonly industries = INDUSTRIES;

  /** Two rows once there are enough companies to fill them; otherwise one. */
  readonly rows = computed(() => {
    const list = this.companies();
    if (list.length < 8) {
      return [list];
    }
    const half = Math.ceil(list.length / 2);
    return [list.slice(0, half), list.slice(half)];
  });
}
