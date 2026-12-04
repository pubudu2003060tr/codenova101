import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../core/auth.service';

/** Figma: Public / Top nav, plus a footer. On small screens the nav folds into a menu button. */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="public-shell">
      <header class="public-header" [class.open]="menuOpen()">
        <a routerLink="/" class="wordmark" aria-label="Talenta home"><img class="wordmark-mark" src="images/talenta-mark.png" alt="" width="35" height="32" />Talenta</a>
        <button type="button" class="menu-toggle btn-ghost" (click)="menuOpen.set(!menuOpen())" [attr.aria-expanded]="menuOpen()" aria-controls="public-nav" aria-label="Menu">
          <span class="icon" aria-hidden="true">{{ menuOpen() ? 'close' : 'menu' }}</span>
        </button>
        <nav id="public-nav" class="nav-center" aria-label="Main">
          <a class="btn" routerLink="/jobs" routerLinkActive="active">Jobs</a>
          <a class="btn" routerLink="/companies" routerLinkActive="active">Companies</a>
        </nav>
        <div class="nav-actions">
          @if (auth.isLoggedIn()) {
            <a class="btn" [routerLink]="auth.homeUrl()">My dashboard</a>
            <button type="button" class="btn-primary" (click)="auth.logout()">Log out</button>
          } @else {
            <a class="btn" routerLink="/recruiter/login">For recruiters</a>
            <a class="btn" routerLink="/applicant/login">Log in</a>
            <a class="btn btn-primary" routerLink="/applicant/register">Sign up</a>
          }
        </div>
      </header>
      <main class="public-main">
        <router-outlet />
      </main>
      <footer class="public-footer">
        <div class="footer-grid">
          <div class="footer-brand">
            <a routerLink="/" class="wordmark" aria-label="Talenta home"><img class="wordmark-mark" src="images/talenta-mark.png" alt="" width="35" height="32" />Talenta</a>
            <p>AI-powered recruitment and career development. See your gaps, plan your growth, hire on evidence.</p>
          </div>
          <nav aria-labelledby="footer-seekers">
            <h2 id="footer-seekers">Job seekers</h2>
            <ul>
              <li><a routerLink="/jobs">Browse jobs</a></li>
              <li><a routerLink="/companies">Companies</a></li>
              <li><a routerLink="/applicant/register">Analyse my CV</a></li>
            </ul>
          </nav>
          <nav aria-labelledby="footer-recruiters">
            <h2 id="footer-recruiters">Recruiters</h2>
            <ul>
              <li><a routerLink="/" fragment="why">Why Talenta</a></li>
              <li><a routerLink="/recruiter/register">Start hiring</a></li>
              <li><a routerLink="/recruiter/login">Recruiter log in</a></li>
            </ul>
          </nav>
          <nav aria-labelledby="footer-account">
            <h2 id="footer-account">Account</h2>
            <ul>
              @if (auth.isLoggedIn()) {
                <li><a [routerLink]="auth.homeUrl()">My dashboard</a></li>
              } @else {
                <li><a routerLink="/applicant/login">Applicant log in</a></li>
                <li><a routerLink="/recruiter/login">Recruiter log in</a></li>
                <li><a routerLink="/applicant/register">Sign up</a></li>
              }
            </ul>
          </nav>
        </div>
        <div class="footer-bottom">
          <span>© {{ year }} Talenta</span>
          <span>AI results are advisory. Decisions stay with people.</span>
        </div>
      </footer>
    </div>
  `,
})
export class PublicLayout {
  readonly auth = inject(AuthService);
  readonly menuOpen = signal(false);
  readonly year = new Date().getFullYear();

  constructor() {
    // Close the mobile menu after navigating.
    inject(Router)
      .events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.menuOpen.set(false));
  }
}
