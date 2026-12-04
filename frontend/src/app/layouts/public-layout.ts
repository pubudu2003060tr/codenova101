import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="public-header">
      <a routerLink="/" class="brand">CodeNova Careers</a>
      <nav aria-label="Main">
        <a routerLink="/jobs" routerLinkActive="active">Jobs</a>
        @if (auth.isLoggedIn()) {
          <a [routerLink]="auth.homeUrl()">My dashboard</a>
          <button type="button" (click)="auth.logout()">Log out</button>
        } @else {
          <a routerLink="/login" routerLinkActive="active">Log in</a>
          <a routerLink="/register" routerLinkActive="active">Register</a>
        }
      </nav>
    </header>
    <main class="public-main">
      <router-outlet />
    </main>
  `,
})
export class PublicLayout {
  readonly auth = inject(AuthService);
}
