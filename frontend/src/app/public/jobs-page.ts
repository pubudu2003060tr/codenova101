import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { JobBrowser } from '../jobs/job-browser';

/** `/jobs`: search and filter open jobs. Query parameters bind to inputs and are passed to the browser. */
@Component({
  selector: 'app-jobs-page',
  imports: [JobBrowser],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="intro">
      <h1>Find your next role</h1>
      <p>Open jobs from companies on codenova. Open one to apply or to see how well your CV matches it.</p>
    </header>
    <app-job-browser
      basePath="/jobs"
      heading="All open jobs"
      [q]="q()"
      [companyId]="companyId()"
      [category]="category()"
      [location]="location()"
      [employmentType]="employmentType()"
    />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 24px; }
    .intro h1 { margin: 0 0 6px; font-size: clamp(30px, 4vw, 40px); letter-spacing: -0.01em; }
    .intro p { margin: 0; color: var(--muted); font-size: 16px; }
  `,
})
export class JobsPage {
  readonly q = input<string>();
  readonly companyId = input<string>();
  readonly category = input<string>();
  readonly location = input<string>();
  readonly employmentType = input<string>();
}
