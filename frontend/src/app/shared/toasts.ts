import { Component, inject } from '@angular/core';
import { NotificationService } from '../core/notification.service';

/** App-wide messages. Rendered once in the root component. */
@Component({
  selector: 'app-toasts',
  template: `
    <div class="toasts" aria-live="polite">
      @for (notice of notifications.notices(); track notice.id) {
        <div class="toast" [class.toast-error]="notice.kind === 'error'" [attr.role]="notice.kind === 'error' ? 'alert' : 'status'">
          <span>{{ notice.text }}</span>
          <button type="button" (click)="notifications.dismiss(notice.id)" aria-label="Dismiss"><span class="icon" aria-hidden="true">close</span></button>
        </div>
      }
    </div>
  `,
})
export class Toasts {
  readonly notifications = inject(NotificationService);
}
