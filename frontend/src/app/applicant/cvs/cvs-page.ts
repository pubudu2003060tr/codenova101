import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { CvService } from '../../core/api/cv.service';
import { liveList } from '../../core/live-resource';
import { openFileInNewTab } from '../../core/open-file';
import { Cv } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { EmptyState } from '../../shared/empty-state';
import { CvCard } from './cv-card';
import { CvUploader } from '../../shared/cv-uploader';

/** My CVs: upload, follow processing, view the extracted profile, retry and delete. */
@Component({
  selector: 'app-cvs-page',
  imports: [CvUploader, CvCard, EmptyState, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>My CVs</h1>
        <p>Upload a CV once and use it for any number of analyses.</p>
      </div>
    </header>

    <app-cv-uploader (uploaded)="cvs.upsert($event)" (duplicate)="onDuplicate()" />

    <section class="list" aria-label="Your CVs">
      @if (cvs.loadError(); as error) {
        <div class="status status-failed" role="alert">
          <div class="status-text"><strong>Could not load your CVs</strong><span>{{ error.message }}</span></div>
          <button type="button" class="btn-primary" (click)="cvs.reload()">Try again</button>
        </div>
      } @else if (cvs.items(); as items) {
        @for (cv of items; track cv.id) {
          <app-cv-card
            [cv]="cv"
            [busy]="busyId() === cv.id"
            (retry)="retry(cv)"
            (remove)="toDelete.set(cv)"
            (openFile)="openFile(cv)"
          />
        } @empty {
          <app-empty-state icon="description" title="No CVs yet" message="Upload a text-based PDF or TXT file to get started." />
        }
        @if (cvs.hasMore()) {
          <button type="button" class="btn-ghost load-more" (click)="cvs.loadMore()" [disabled]="cvs.loadingMore()">
            {{ cvs.loadingMore() ? 'Loading...' : 'Load more' }}
          </button>
        }
      } @else {
        <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading your CVs...</p>
      }
    </section>

    <app-confirm-dialog
      [open]="toDelete() !== null"
      title="Delete this CV?"
      [message]="'Deleting ' + (toDelete()?.fileName ?? 'this CV') + ' also deletes its analyses and roadmaps. This cannot be undone.'"
      confirmLabel="Delete"
      [danger]="true"
      [busy]="busyId() !== null"
      (confirmed)="confirmDelete()"
      (cancelled)="toDelete.set(null)"
    />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .list { display: flex; flex-direction: column; gap: 12px; }
    .load-more { align-self: center; }
  `,
})
export class CvsPage {
  private readonly api = inject(CvService);
  private readonly notifications = inject(NotificationService);

  readonly cvs = liveList('CV', (page) => this.api.list(20, page), (id) => this.api.get(id));
  readonly toDelete = signal<Cv | null>(null);
  readonly busyId = signal<string | null>(null);

  onDuplicate(): void {
    this.notifications.info('You have already uploaded this file. It is in the list below.');
  }

  retry(cv: Cv): void {
    this.busyId.set(cv.id);
    this.api.retry(cv.id).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.cvs.upsert(updated);
      },
      error: () => this.busyId.set(null),
    });
  }

  confirmDelete(): void {
    const cv = this.toDelete();
    if (!cv) {
      return;
    }
    this.busyId.set(cv.id);
    this.api.delete(cv.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.toDelete.set(null);
        this.cvs.remove(cv.id);
        this.notifications.info(`${cv.fileName} was deleted.`);
      },
      error: () => {
        // The toast explains why (for example a CV sent with an application); close the dialog.
        this.busyId.set(null);
        this.toDelete.set(null);
      },
    });
  }

  openFile(cv: Cv): void {
    openFileInNewTab(this.api.file(cv.id));
  }
}
