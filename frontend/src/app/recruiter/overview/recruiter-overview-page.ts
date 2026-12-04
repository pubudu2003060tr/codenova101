import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { CompanyService } from '../../core/api/company.service';
import { EvaluationService } from '../../core/api/evaluation.service';
import { RecruiterJobService } from '../../core/api/recruiter-job.service';
import { AuthService } from '../../core/auth.service';
import { Evaluation, Job } from '../../core/models';
import { CoverageBadge } from '../../shared/coverage-badge';
import { EmptyState } from '../../shared/empty-state';
import { ListRow } from '../../shared/list-row';
import { SOURCE_LABELS, candidateName, isComparable, pointsToVerify } from '../recruiter-labels';

interface Banner {
  title: string;
  text: string;
  link: string | unknown[];
  action: string;
}

const TOP_COUNT = 3;
type Loaded<T> = { value: T } | { error: true };

/**
 * Recruiter dashboard (Figma: "Recruiter / Dashboard"): welcome, a banner for the most relevant job (or the next
 * setup step) and its top candidates.
 */
@Component({
  selector: 'app-recruiter-overview-page',
  imports: [RouterLink, ListRow, CoverageBadge, EmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Welcome {{ name() }}!</h1>
        <p>Review candidates and manage your open roles</p>
      </div>
    </header>

    @if (banner(); as b) {
      <a class="banner" [routerLink]="b.link">
        <img src="images/banner-illustration.svg" alt="" width="1120" height="232" />
        <span class="banner-text">
          <strong>{{ b.title }}</strong>
          <span>{{ b.text }}</span>
          <span class="banner-action">{{ b.action }} <span class="icon" aria-hidden="true">arrow_forward</span></span>
        </span>
      </a>
    } @else {
      <div class="banner banner-loading" aria-hidden="true"></div>
    }

    @if (featured(); as job) {
      <section class="top" aria-labelledby="top-title">
        <div class="section-head">
          <h2 id="top-title">Top candidates</h2>
          <a [routerLink]="['/recruiter/jobs', job.id, 'candidates']">View all</a>
        </div>
        @if (top(); as rows) {
          @for (e of rows; track e.id) {
            <app-list-row
              icon="description"
              [title]="candidate(e)"
              [subtitle]="source(e) + ' · ' + job.title"
              [link]="['/recruiter/jobs', job.id, 'candidates', e.id]"
            >
              <span class="state">{{ e.outdated ? 'Outdated' : verifyCount(e) ? 'To verify' : 'Ready to review' }}</span>
              @if (e.score) {
                <app-coverage-badge [coverage]="e.score.coverage" [explanation]="e.score.explanation" />
              }
            </app-list-row>
          } @empty {
            <app-empty-state icon="group" title="No evaluated candidates yet" message="Upload CVs to see how candidates cover this job's requirements.">
              <a class="btn btn-primary" [routerLink]="['/recruiter/jobs', job.id, 'candidates']">Upload CVs</a>
            </app-empty-state>
          }
        } @else {
          <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading candidates...</p>
        }
      </section>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    .banner {
      position: relative;
      display: flex;
      align-items: center;
      min-height: 232px;
      overflow: hidden;
      border-radius: var(--radius-xl);
      background: var(--accent);
      color: var(--white);
      text-decoration: none;
    }
    .banner:hover { color: var(--white); }
    .banner-loading { opacity: 0.4; }
    .banner img { position: absolute; top: 0; left: 16px; height: 100%; width: auto; max-width: none; pointer-events: none; }
    .banner-text { position: relative; display: flex; flex-direction: column; gap: 12px; padding: 40px 48px; max-width: 520px; }
    .banner-text strong { font-size: 28px; font-weight: 600; line-height: 1.2; }
    .banner-text > span { font-size: 16px; }
    .banner-action { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
    .banner-action .icon { transition: transform 0.15s; }
    .banner:hover .banner-action .icon { transform: translateX(3px); }
    .top { display: flex; flex-direction: column; gap: 12px; }
    .section-head { display: flex; align-items: baseline; justify-content: space-between; }
    .section-head h2 { margin: 0; }
    .state { font-size: 14px; font-weight: 600; }
    @media (max-width: 900px) { .banner img { opacity: 0.25; } }
  `,
})
export class RecruiterOverviewPage {
  private readonly auth = inject(AuthService);
  private readonly jobsApi = inject(RecruiterJobService);
  private readonly evaluationsApi = inject(EvaluationService);
  private readonly datePipe = new DatePipe('en-US');

  readonly name = computed(() => this.auth.user()?.name ?? '');
  readonly candidate = candidateName;
  readonly source = (e: Evaluation) => SOURCE_LABELS[e.source];
  readonly verifyCount = (e: Evaluation) => pointsToVerify(e).length;

  private readonly company = toSignal(
    inject(CompanyService).get().pipe(
      map((value): Loaded<unknown> => ({ value })),
      catchError(() => of<Loaded<unknown>>({ error: true })),
    ),
  );
  private readonly jobs = toSignal(this.jobsApi.list().pipe(catchError(() => of<Job[]>([]))));

  /** The newest published job, else the newest job. */
  readonly featured = computed(() => {
    const jobs = this.jobs() ?? [];
    return jobs.find((j) => j.status === 'PUBLISHED') ?? jobs[0] ?? null;
  });

  private readonly evaluations = toSignal(
    toObservable(this.featured).pipe(
      switchMap((job) => (job ? this.evaluationsApi.list(job.id).pipe(catchError(() => of<Evaluation[]>([]))) : of(null))),
    ),
  );

  readonly top = computed(() => {
    const list = this.evaluations();
    if (!list) {
      return null;
    }
    return list
      .filter((e) => e.status === 'COMPLETED' && e.score)
      .sort((a, b) => Number(isComparable(b)) - Number(isComparable(a)) || (b.score!.coverage - a.score!.coverage))
      .slice(0, TOP_COUNT);
  });

  readonly banner = computed<Banner | null>(() => {
    const company = this.company();
    const jobs = this.jobs();
    if (company === undefined || jobs === undefined) {
      return null;
    }
    if ('error' in company && !jobs.length) {
      return {
        title: 'Set up your company',
        text: 'Add your company profile, then post a job to start evaluating candidates.',
        link: '/recruiter/company',
        action: 'Create company profile',
      };
    }
    const job = this.featured();
    if (!job) {
      return {
        title: 'Post your first job',
        text: 'Requirements are extracted from the job text, then every CV is evaluated against them.',
        link: '/recruiter/jobs/new',
        action: 'Create a job',
      };
    }
    const evaluated = this.evaluations()?.filter((e) => e.status === 'COMPLETED').length ?? job.candidateCount ?? 0;
    const closes = job.deadline ? `closes ${this.datePipe.transform(job.deadline, 'd MMM y')}` : null;
    return {
      title: job.status === 'PUBLISHED' ? `${job.title} is open` : `${job.title} (${job.status === 'DRAFT' ? 'draft' : 'closed'})`,
      text: [`${evaluated} ${evaluated === 1 ? 'candidate' : 'candidates'} evaluated`, closes].filter(Boolean).join(' · '),
      link: ['/recruiter/jobs', job.id, 'candidates'],
      action: 'Review candidates',
    };
  });
}
