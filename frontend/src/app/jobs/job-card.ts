import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Job } from '../core/models';
import { Chip } from '../shared/chip';
import { EMPLOYMENT_TYPE_LABELS } from '../shared/labels';
import { CompanyLogo } from './company-logo';

const SKILLS_SHOWN = 3;

/** An open job in a grid (Figma: job card on "Public / Home"). The whole card links to the job. */
@Component({
  selector: 'app-job-card',
  imports: [RouterLink, DatePipe, Chip, CompanyLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let j = job();
    <a class="card-link" [routerLink]="link()">
      <div class="head">
        <app-company-logo [name]="j.company?.name" [logoUrl]="j.company?.logoUrl" [size]="40" />
        <div class="title">
          <h3>{{ j.title }}</h3>
          <p>{{ place() }}</p>
        </div>
      </div>
      <div class="chips">
        @if (j.employmentType) {
          <app-chip variant="soft">{{ employment[j.employmentType] }}</app-chip>
        }
        @if (j.category) {
          <app-chip variant="muted">{{ j.category }}</app-chip>
        }
      </div>
      @if (skills()) {
        <p class="skills">{{ skills() }}</p>
      }
      <div class="foot">
        <span class="btn">View job</span>
        @if (j.deadline) {
          <small>Apply by {{ j.deadline | date: 'd MMM' }}</small>
        }
      </div>
    </a>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .card-link {
      display: flex;
      flex-direction: column;
      gap: 12px;
      height: 100%;
      padding: 20px;
      border: 1px solid transparent;
      border-radius: var(--radius-card);
      background: var(--white);
      color: inherit;
      text-decoration: none;
      transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
    }
    .card-link:hover { color: inherit; border-color: var(--accent-mid); box-shadow: 0 8px 24px rgb(74 102 232 / 0.1); transform: translateY(-2px); }
    .card-link:focus-visible { outline: none; box-shadow: var(--focus-ring); }
    .head { display: flex; gap: 12px; align-items: center; min-width: 0; }
    .title { min-width: 0; }
    h3 { margin: 0; font-size: 18px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .title p { margin: 2px 0 0; color: var(--muted); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chips { display: flex; gap: 6px; flex-wrap: wrap; }
    .skills { margin: 0; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; }
    .foot .btn { min-height: 36px; padding: 0 16px; font-size: 13px; }
    .card-link:hover .btn { border-color: var(--accent); color: var(--accent); }
    small { color: var(--muted); font-size: 12px; }
  `,
})
export class JobCard {
  readonly job = input.required<Job>();
  readonly link = input.required<string | unknown[]>();
  readonly employment = EMPLOYMENT_TYPE_LABELS;

  readonly place = computed(() => [this.job().company?.name, this.job().location].filter(Boolean).join(' · '));
  readonly skills = computed(() => this.job().requiredSkills.slice(0, SKILLS_SHOWN).join(' · '));
}
