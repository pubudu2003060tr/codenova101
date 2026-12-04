import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { RealtimeService } from '../core/realtime.service';

/** Top bar of the dashboard: live-update indicator, avatar, name and role. Logout is in the sidebar. */
@Component({
  selector: 'app-user-menu',
  template: `
    <div class="user-menu">
      <span
        class="realtime"
        [class.realtime-on]="realtime.connected()"
        [title]="realtime.connected() ? 'Live updates on' : 'Live updates off; pages refresh every 10 seconds'"
      >
        {{ realtime.connected() ? 'Live' : 'Offline' }}
      </span>
      <span class="round-icon" aria-hidden="true"><span class="icon">person</span></span>
      <div class="user-identity">
        <span class="user-name">{{ auth.user()?.name }}</span>
        <span class="user-role">{{ roleLabel() }}</span>
      </div>
    </div>
  `,
})
export class UserMenu {
  readonly auth = inject(AuthService);
  readonly realtime = inject(RealtimeService);
  readonly roleLabel = computed(() => (this.auth.user()?.role === 'RECRUITER' ? 'Recruiter' : 'Applicant'));
}
