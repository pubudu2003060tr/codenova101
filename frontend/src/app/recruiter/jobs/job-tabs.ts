import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Links between the pages of one job: details, applications, candidates, comparison and the knowledge graph. */
@Component({
  selector: 'app-job-tabs',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Job pages">
      <a [routerLink]="['/recruiter/jobs', jobId()]" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Details</a>
      <a [routerLink]="['/recruiter/jobs', jobId(), 'applications']" routerLinkActive="active">Applications</a>
      <a [routerLink]="['/recruiter/jobs', jobId(), 'candidates']" routerLinkActive="active">Candidates</a>
      <a [routerLink]="['/recruiter/jobs', jobId(), 'comparison']" routerLinkActive="active">Comparison</a>
      <a [routerLink]="['/recruiter/jobs', jobId(), 'graph']" routerLinkActive="active">Knowledge graph</a>
    </nav>
  `,
  styles: `
    nav { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: var(--radius-pill); background: var(--white); width: fit-content; }
    a {
      padding: 8px 16px;
      border-radius: var(--radius-pill);
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
      transition: background-color 0.15s, color 0.15s;
    }
    a:hover { color: var(--ink); }
    a.active { background: var(--accent-soft); color: var(--accent); }
  `,
})
export class JobTabs {
  readonly jobId = input.required<string>();
}
