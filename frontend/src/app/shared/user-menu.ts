import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';

/** Top bar of the dashboard: avatar, name and role. Logout is in the sidebar. */
@Component({
  selector: 'app-user-menu',
  template: `
    <div class="user-menu">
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
  readonly roleLabel = computed(() => (this.auth.user()?.role === 'RECRUITER' ? 'Recruiter' : 'Applicant'));
}
