import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthCopy } from './auth-copy';

/** Split auth screen: accent panel with the illustration on the left, the form (projected) on the right. */
@Component({
  selector: 'app-auth-shell',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-split">
      <aside class="auth-panel">
        <a routerLink="/" class="wordmark">codenova</a>
        <div class="auth-panel-copy">
          <p class="auth-panel-title">{{ copy().panelTitle }}</p>
          <p>{{ copy().panelText }}</p>
        </div>
        <img class="auth-art" src="images/banner-illustration.svg" alt="" width="1120" height="232" />
      </aside>
      <main class="auth-main">
        <section class="auth-form" [attr.aria-labelledby]="headingId()">
          <a routerLink="/" class="wordmark auth-mobile-brand">codenova</a>
          <span class="auth-badge">{{ copy().badge }}</span>
          <ng-content />
        </section>
      </main>
    </div>
  `,
})
export class AuthShell {
  readonly copy = input.required<AuthCopy>();
  readonly headingId = input('auth-title');
}
