import { ChangeDetectionStrategy, Component, effect, inject, model } from '@angular/core';
import { CvService } from '../../core/api/cv.service';
import { liveList } from '../../core/live-resource';
import { Cv } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { CvSummary } from '../cvs/cv-summary';
import { CvUploader } from '../cvs/cv-uploader';

/**
 * Step 1 of a new analysis: upload a CV or pick one (Figma: "1. Your CV"). A CV that is still being read can be
 * picked; the analysis waits for it. A failed CV cannot.
 */
@Component({
  selector: 'app-cv-picker',
  imports: [CvUploader, CvSummary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cv-uploader (uploaded)="onUploaded($event)" (duplicate)="onDuplicate($event)" />

    @if (cvs.items(); as items) {
      <div class="options" role="radiogroup" aria-label="Your CVs">
        @for (cv of items; track cv.id) {
          <label class="option" [class.selected]="selectedId() === cv.id" [class.disabled]="cv.status === 'FAILED'">
            <input
              type="radio"
              name="cv"
              [value]="cv.id"
              [checked]="selectedId() === cv.id"
              [disabled]="cv.status === 'FAILED'"
              (change)="selectedId.set(cv.id)"
            />
            <app-cv-summary [cv]="cv" />
          </label>
        }
        @if (cvs.hasMore()) {
          <button type="button" class="btn-ghost load-more" (click)="cvs.loadMore()" [disabled]="cvs.loadingMore()">
            {{ cvs.loadingMore() ? 'Loading...' : 'Load more' }}
          </button>
        }
      </div>
    } @else if (cvs.loadError(); as error) {
      <p class="form-error" role="alert">{{ error.message }}</p>
    } @else {
      <p class="muted" role="status">Loading your CVs...</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .options { display: flex; flex-direction: column; gap: 12px; }
    .load-more { align-self: center; }
    .option {
      position: relative;
      display: block;
      padding: 14px;
      border: 1px solid var(--line);
      border-radius: 14px;
      cursor: pointer;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .option:hover:not(.disabled) { border-color: var(--accent-mid); }
    .option.selected { border-color: var(--accent); }
    .option:has(input:focus-visible) { box-shadow: var(--focus-ring); }
    .option.disabled { cursor: not-allowed; opacity: 0.6; }
    input { position: absolute; opacity: 0; pointer-events: none; }
  `,
})
export class CvPicker {
  private readonly api = inject(CvService);
  private readonly notifications = inject(NotificationService);

  /** The chosen CV id (two-way bound). */
  readonly selectedId = model<string | null>(null);

  readonly cvs = liveList('CV', (page) => this.api.list(20, page), (id) => this.api.get(id));

  constructor() {
    // Pick the newest usable CV when nothing is chosen yet.
    effect(() => {
      const items = this.cvs.items();
      if (items && !this.selectedId()) {
        const first = items.find((cv) => cv.status !== 'FAILED');
        if (first) {
          this.selectedId.set(first.id);
        }
      }
    });
  }

  onUploaded(cv: Cv): void {
    this.cvs.upsert(cv);
    this.selectedId.set(cv.id);
  }

  onDuplicate(existingId: string): void {
    this.selectedId.set(existingId);
    this.notifications.info('You have already uploaded this file, so it is selected.');
  }
}
