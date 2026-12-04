import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Cv } from '../../core/models';
import { FlagList } from '../../shared/flag-list';
import { CvProfile } from '../../shared/cv-profile';
import { CvSummary } from '../../shared/cv-summary';

/** One CV on the My CVs page: summary, actions and, when completed, the extracted profile. */
@Component({
  selector: 'app-cv-card',
  imports: [RouterLink, CvSummary, CvProfile, FlagList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cv-summary [cv]="cv()" />

    <div class="actions">
      @if (cv().status === 'COMPLETED') {
        <a class="btn btn-primary" routerLink="/applicant/analyses/new" [queryParams]="{ cvId: cv().id }">Analyse</a>
        <button type="button" (click)="expanded.set(!expanded())" [attr.aria-expanded]="expanded()">
          {{ expanded() ? 'Hide details' : 'View details' }}
        </button>
      }
      @if (cv().status === 'FAILED') {
        <button type="button" class="btn-primary" (click)="retry.emit()" [disabled]="busy()">Retry</button>
      }
      <button type="button" class="btn-ghost" (click)="openFile.emit()" [disabled]="busy()">
        <span class="icon" aria-hidden="true">open_in_new</span>File
      </button>
      <button type="button" class="btn-ghost" (click)="remove.emit()" [disabled]="busy()" aria-label="Delete CV">
        <span class="icon" aria-hidden="true">delete</span>Delete
      </button>
    </div>

    <app-flag-list [securityFlags]="cv().securityFlags" [timelineFlags]="cv().timelineFlags" />

    @if (cv().textTruncated) {
      <p class="note">This CV is long; only the first 20,000 characters were used.</p>
    }

    @if (expanded() && cv().profile; as profile) {
      <hr />
      <app-cv-profile [profile]="profile" />
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .note { margin: 0; color: var(--muted); font-size: 12px; }
    hr { margin: 4px 0; }
  `,
})
export class CvCard {
  readonly cv = input.required<Cv>();
  /** True while an action on this CV is running. */
  readonly busy = input(false);
  readonly retry = output<void>();
  readonly remove = output<void>();
  readonly openFile = output<void>();

  readonly expanded = signal(false);
}
