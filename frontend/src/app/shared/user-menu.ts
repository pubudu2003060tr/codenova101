import { Component, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { RealtimeService } from '../core/realtime.service';

/** Name of the logged-in user, live-update indicator and logout. */
@Component({
  selector: 'app-user-menu',
  template: `
    <div class="user-menu">
      <span class="user-name">{{ auth.user()?.name }}</span>
      <span class="realtime" [class.realtime-on]="realtime.connected()" [title]="realtime.connected() ? 'Live updates on' : 'Live updates off; pages refresh every 10 seconds'">
        {{ realtime.connected() ? 'Live' : 'Offline' }}
      </span>
      <button type="button" (click)="auth.logout()">Log out</button>
    </div>
  `,
})
export class UserMenu {
  readonly auth = inject(AuthService);
  readonly realtime = inject(RealtimeService);
}
