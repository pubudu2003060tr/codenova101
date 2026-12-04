import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Job } from '../core/models';
import { EMPLOYMENT_TYPE_LABELS } from '../shared/labels';
import { CompanyLogo } from './company-logo';

/** The text of an open job (Figma: main card on "Public / Job details"). */
@Component({
  selector: 'app-job-details',
  imports: [CompanyLogo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let j = job();
    <header>
      <app-company-logo [name]="j.company?.name" [logoUrl]="j.company?.logoUrl" [size]="56" />
      <div>
        <h1>{{ j.title }}</h1>
        <p class="meta">{{ meta() }}</p>
      </div>
    </header>

    <section>
      <h2>Description</h2>
      <p class="pre">{{ j.description }}</p>
    </section>
    @if (responsibilities().length) {
      <section>
        <h2>Responsibilities</h2>
        <ul>
          @for (item of responsibilities(); track $index) { <li>{{ item }}</li> }
        </ul>
      </section>
    }
    @if (j.requiredSkills.length) {
      <section>
        <h2>Required skills</h2>
        <ul class="tags">
          @for (skill of j.requiredSkills; track skill) { <li>{{ skill }}</li> }
        </ul>
      </section>
    }
    @if (j.preferredSkills.length) {
      <section>
        <h2>Preferred skills</h2>
        <ul class="tags soft">
          @for (skill of j.preferredSkills; track skill) { <li>{{ skill }}</li> }
        </ul>
      </section>
    }
    @if (j.qualifications) {
      <section>
        <h2>Qualifications</h2>
        <p class="pre">{{ j.qualifications }}</p>
      </section>
    }
    @if (j.experience) {
      <section>
        <h2>Experience</h2>
        <p>{{ j.experience }}</p>
      </section>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; padding: 28px; border-radius: var(--radius-card); background: var(--white); }
    header { display: flex; gap: 16px; align-items: center; }
    h1 { margin: 0; font-size: 32px; line-height: 1.15; }
    .meta { margin: 6px 0 0; color: var(--muted); font-size: 14px; }
    section { display: flex; flex-direction: column; gap: 8px; }
    h2 { margin: 0; font-size: 17px; font-weight: 600; }
    p { margin: 0; font-size: 15px; line-height: 1.6; }
    .pre { white-space: pre-line; }
    ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; font-size: 15px; }
    .tags { flex-direction: row; flex-wrap: wrap; gap: 6px; padding: 0; list-style: none; }
    .tags li { padding: 6px 12px; border-radius: var(--radius-pill); background: var(--accent); color: var(--white); font-size: 13px; font-weight: 600; }
    .tags.soft li { background: var(--accent-soft); color: var(--accent); }
    @media (max-width: 600px) { :host { padding: 20px; } h1 { font-size: 26px; } }
  `,
})
export class JobDetails {
  readonly job = input.required<Job>();

  readonly meta = computed(() => {
    const j = this.job();
    return [j.company?.name, j.location, j.employmentType ? EMPLOYMENT_TYPE_LABELS[j.employmentType] : null, j.experience, j.category]
      .filter(Boolean)
      .join(' · ');
  });

  /** Responsibilities are free text; each non-empty line becomes a bullet. */
  readonly responsibilities = computed(() =>
    (this.job().responsibilities ?? '')
      .split('\n')
      .map((line) => line.replace(/^[\s•*-]+/, '').trim())
      .filter(Boolean),
  );
}
