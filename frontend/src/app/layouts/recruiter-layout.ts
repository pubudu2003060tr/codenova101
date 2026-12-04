import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { Brand } from '../shared/brand';
import { currentUrl } from '../shared/current-url';
import { sidebarDrawer } from '../shared/sidebar-drawer';
import { UserMenu } from '../shared/user-menu';

/** Pages that work on one job. The sidebar opens the job list with `?pick=<section>` so the user picks a job first. */
type JobSection = 'applications' | 'candidates' | 'comparison' | 'graph';

@Component({
  selector: 'app-recruiter-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Brand, UserMenu],
  template: `
    <div class="dashboard" [class.nav-open]="drawer.open()">
      <aside id="sidebar" class="sidebar">
        <app-brand />
        <nav aria-label="Recruiter">
          <p class="nav-section">Hiring</p>
          <a class="nav-item" routerLink="/recruiter" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <span class="icon" aria-hidden="true">home</span>Dashboard
          </a>
          <a class="nav-item" routerLink="/recruiter/jobs" [class.active]="activeSection() === 'jobs'">
            <span class="icon" aria-hidden="true">work</span>Jobs
          </a>
          <a class="nav-item" routerLink="/recruiter/jobs" [queryParams]="{ pick: 'applications' }" [class.active]="activeSection() === 'applications'">
            <span class="icon" aria-hidden="true">inbox</span>Applications
          </a>

          <hr class="nav-divider" />
          <p class="nav-section">Evaluate</p>
          <a class="nav-item" routerLink="/recruiter/jobs" [queryParams]="{ pick: 'candidates' }" [class.active]="activeSection() === 'candidates'">
            <span class="icon" aria-hidden="true">group</span>Candidates
          </a>
          <a class="nav-item" routerLink="/recruiter/jobs" [queryParams]="{ pick: 'comparison' }" [class.active]="activeSection() === 'comparison'">
            <span class="icon" aria-hidden="true">view_column_2</span>Comparison
          </a>
          <a class="nav-item" routerLink="/recruiter/jobs" [queryParams]="{ pick: 'graph' }" [class.active]="activeSection() === 'graph'">
            <span class="icon" aria-hidden="true">share</span>Knowledge graph
          </a>

          <hr class="nav-divider" />
          <a class="nav-item" routerLink="/recruiter/company" routerLinkActive="active">
            <span class="icon" aria-hidden="true">apartment</span>Company
          </a>
          <a class="nav-item" routerLink="/recruiter/settings" routerLinkActive="active">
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
export class RecruiterLayout {
  readonly auth = inject(AuthService);
  private readonly url = currentUrl();
  /** On small screens the sidebar is a drawer opened from the menu button. */
  readonly drawer = sidebarDrawer(this.url);

  /** Which jobs-related item is active: a per-job page or picker highlights its section, other job pages "Jobs". */
  readonly activeSection = computed<JobSection | 'jobs' | null>(() => {
    const [path, query = ''] = this.url().split('?');
    if (!path.startsWith('/recruiter/jobs')) {
      return null;
    }
    const pick = new URLSearchParams(query).get('pick');
    const section = path.match(/^\/recruiter\/jobs\/[^/]+\/(applications|candidates|comparison|graph)(\/|$)/)?.[1] ?? pick;
    return isJobSection(section) ? section : 'jobs';
  });
}

function isJobSection(value: string | null | undefined): value is JobSection {
  return value === 'applications' || value === 'candidates' || value === 'comparison' || value === 'graph';
}
