import { Component, input, output } from '@angular/core';
import { TaskError, TaskStatus } from '../core/models';

/**
 * Shows the state of background work in one consistent way. Put the finished content inside the element; it is shown
 * only when the status is COMPLETED.
 *
 *   <app-status-view [status]="cv.status" [error]="cv.error" (retry)="retry()"> ...content... </app-status-view>
 */
@Component({
  selector: 'app-status-view',
  template: `
    @switch (status()) {
      @case ('PENDING') {
        <p class="status status-pending" role="status">{{ pendingText() }}</p>
      }
      @case ('PROCESSING') {
        <p class="status status-processing" role="status">{{ processingText() }}</p>
      }
      @case ('FAILED') {
        <div class="status status-failed" role="alert">
          <p>{{ error()?.message || 'This could not be completed.' }}</p>
          @if (retryable()) {
            <button type="button" (click)="retry.emit()" [disabled]="retrying()">
              {{ retrying() ? 'Retrying...' : 'Retry' }}
            </button>
          }
        </div>
      }
      @case ('COMPLETED') {
        <ng-content />
      }
    }
  `,
})
export class StatusView {
  readonly status = input.required<TaskStatus>();
  readonly error = input<TaskError | null>(null);
  readonly pendingText = input('Waiting to start...');
  readonly processingText = input('AI analysis in progress. This can take a minute...');
  readonly retryable = input(true);
  readonly retrying = input(false);
  readonly retry = output<void>();
}
