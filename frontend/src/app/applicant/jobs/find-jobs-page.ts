import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { JobBrowser } from '../../jobs/job-browser';

/** Find jobs inside the applicant dashboard. Jobs open at /applicant/jobs/:id. */
@Component({
  selector: 'app-find-jobs-page',
  imports: [JobBrowser],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Find jobs</h1>
        <p>Open a job to apply, or to see how your CV matches it before you do.</p>
      </div>
    </header>
    <app-job-browser
      basePath="/applicant/jobs"
      heading="Open jobs"
      [q]="q()"
      [companyId]="companyId()"
      [category]="category()"
      [location]="location()"
      [employmentType]="employmentType()"
    />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
  `,
})
export class FindJobsPage {
  readonly q = input<string>();
  readonly companyId = input<string>();
  readonly category = input<string>();
  readonly location = input<string>();
  readonly employmentType = input<string>();
}
