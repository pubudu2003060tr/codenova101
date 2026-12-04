import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { Brand } from '../shared/brand';
import { currentUrl } from '../shared/current-url';
import { sidebarDrawer } from '../shared/sidebar-drawer';
import { UserMenu } from '../shared/user-menu';

@Component({
  selector: 'app-applicant-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Brand, UserMenu],
  template: `
    <div class="dashboard" [class.nav-open]="drawer.open()">
      <aside id="sidebar" class="sidebar">
        <app-brand />
        <nav aria-label="Applicant">
          <p class="nav-section">Career</p>
          <a class="nav-item" routerLink="/applicant" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <span class="icon" aria-hidden="true">home</span>Dashboard
          </a>
          <a class="nav-item" routerLink="/applicant/analyses/new" routerLinkActive="active">
            <span class="icon" aria-hidden="true">search</span>New analysis
          </a>
          <a class="nav-item" routerLink="/applicant/cvs" routerLinkActive="active">
            <span class="icon" aria-hidden="true">description</span>My CVs
          </a>
          <a class="nav-item" routerLink="/applicant/analyses" [class.active]="analysesActive()">
            <span class="icon" aria-hidden="true">bar_chart</span>Analyses
          </a>
          <a class="nav-item" routerLink="/applicant/roadmaps" routerLinkActive="active">
            <span class="icon" aria-hidden="true">map</span>Roadmaps
          </a>

          <hr class="nav-divider" />
          <p class="nav-section">Jobs</p>
          <a class="nav-item" routerLink="/applicant/jobs" routerLinkActive="active">
            <span class="icon" aria-hidden="true">work</span>Browse jobs
          </a>
          <a class="nav-item" routerLink="/applicant/applications" routerLinkActive="active">
            <span class="icon" aria-hidden="true">send</span>My applications
          </a>

          <hr class="nav-divider" />
          <a class="nav-item" routerLink="/applicant/profile" routerLinkActive="active">
            <span class="icon" aria-hidden="true">person</span>Profile
          </a>
          <button type="button" class="nav-item" (click)="auth.logout()">
            <span class="icon" aria-hidden="true">logout</span>Log out
          </button>
        </nav>
      </aside>
      <div class="sidebar-backdrop" aria-hidden="true" (click)="drawer.close()"></div>
      <div class="dashboard-body">
        <header class="dashboard-header">
          <button
            type="button"
            class="menu-button btn-ghost"
            (click)="drawer.toggle()"
            [attr.aria-expanded]="drawer.open()"
            aria-controls="sidebar"
            aria-label="Menu"
          >
            <span class="icon" aria-hidden="true">{{ drawer.open() ? 'close' : 'menu' }}</span>
          </button>
          <app-user-menu />
        </header>
        <main class="dashboard-main"><router-outlet /></main>
      </div>
    </div>
  `,
})
export class ApplicantLayout {
  readonly auth = inject(AuthService);
  private readonly url = currentUrl();
  /** On small screens the sidebar is a drawer opened from the menu button. */
  readonly drawer = sidebarDrawer(this.url);

  /** "Analyses" covers the list and results, but not "New analysis", which has its own item. */
  readonly analysesActive = computed(() => {
    const path = this.url().split('?')[0];
    return path.startsWith('/applicant/analyses') && path !== '/applicant/analyses/new';
  });
}
