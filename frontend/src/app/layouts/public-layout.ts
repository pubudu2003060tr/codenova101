import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

/** Figma: Public / Top nav. */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="public-shell">
      <header class="public-header">
        <a routerLink="/" class="wordmark">codenova</a>
        <nav class="nav-center" aria-label="Main">
          <a class="btn" routerLink="/jobs" routerLinkActive="active">Jobs</a>
        </nav>
        <div class="nav-actions">
          @if (auth.isLoggedIn()) {
            <a class="btn" [routerLink]="auth.homeUrl()">My dashboard</a>
            <button type="button" class="btn-primary" (click)="auth.logout()">Log out</button>
          } @else {
            <a class="btn" routerLink="/login">Log in</a>
            <a class="btn btn-primary" routerLink="/register">Sign up</a>
          }
        </div>
      </header>
      <main class="public-main">
        <router-outlet />
      </main>
    </div>
  `,
})
export class PublicLayout {
  readonly auth = inject(AuthService);
}
