import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CandidateProfile } from '../core/models';

/** What was read from a CV: headline, skills with evidence, experience, education, certifications and projects. */
@Component({
  selector: 'app-cv-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = profile();
    @if (p.headline || p.totalExperienceYears != null) {
      <p class="headline">
        {{ p.headline }}
        @if (p.totalExperienceYears != null) {
          <span class="muted"> · {{ p.totalExperienceYears }} years of experience</span>
        }
      </p>
    }

    @if (p.skills.length) {
      <section>
        <h4>Skills</h4>
        <ul class="tags">
          @for (skill of p.skills; track skill.name) {
            <li [attr.title]="skill.evidence">{{ skill.name }}</li>
          }
        </ul>
      </section>
    }

    <div class="grid">
      @if (p.experience.length) {
        <section>
          <h4>Experience</h4>
          <ul class="entries">
            @for (job of p.experience; track $index) {
              <li>
                <strong>{{ job.title }}</strong>
                @if (job.company) { <span> · {{ job.company }}</span> }
                <small>{{ job.startDate || '?' }} – {{ job.current ? 'present' : job.endDate || '?' }}</small>
              </li>
            }
          </ul>
        </section>
      }
      @if (p.education.length || p.certifications.length) {
        <section>
          <h4>Education and certifications</h4>
          <ul class="entries">
            @for (item of p.education; track $index) {
              <li>
                <strong>{{ item.qualification }}</strong>
                @if (item.institution) { <span> · {{ item.institution }}</span> }
                @if (item.year) { <small>{{ item.year }}</small> }
              </li>
            }
            @for (cert of p.certifications; track $index) {
              <li><strong>{{ cert }}</strong></li>
            }
          </ul>
        </section>
      }
      @if (p.projects.length) {
        <section>
          <h4>Projects</h4>
          <ul class="entries">
            @for (project of p.projects; track $index) {
              <li>
                <strong>{{ project.name }}</strong>
                @if (project.skills.length) { <small>{{ project.skills.join(' · ') }}</small> }
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    .headline { margin: 0; font-size: 15px; font-weight: 600; }
    h4 { margin: 0 0 8px; color: var(--muted); font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .tags li { padding: 4px 10px; border-radius: 999px; background: var(--canvas); font-size: 12px; font-weight: 600; cursor: default; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
    .entries { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; font-size: 13px; }
    .entries strong { font-weight: 600; }
    .entries span { color: var(--muted); }
    .entries small { display: block; color: var(--muted); font-size: 12px; }
  `,
})
export class CvProfile {
  readonly profile = input.required<CandidateProfile>();
}
