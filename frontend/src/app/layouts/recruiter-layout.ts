import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserMenu } from '../shared/user-menu';

@Component({
  selector: 'app-recruiter-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, UserMenu],
  template: `
    <div class="dashboard">
      <aside class="sidebar">
        <a routerLink="/" class="brand">CodeNova Careers</a>
        <nav aria-label="Recruiter">
          <a routerLink="/recruiter" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Overview</a>
          <a routerLink="/recruiter/company" routerLinkActive="active">Company Profile</a>
          <a routerLink="/recruiter/jobs" routerLinkActive="active">Job Vacancies</a>
          <a routerLink="/recruiter/settings" routerLinkActive="active">Settings</a>
        </nav>
        <p class="sidebar-hint">Applications, candidate evaluation, comparison and the skill graph open from a job.</p>
      </aside>
      <div class="dashboard-body">
        <header class="dashboard-header"><app-user-menu /></header>
        <main class="dashboard-main"><router-outlet /></main>
      </div>
    </div>
  `,
})
export class RecruiterLayout {}
