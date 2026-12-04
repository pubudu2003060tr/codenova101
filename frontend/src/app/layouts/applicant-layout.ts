import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserMenu } from '../shared/user-menu';

@Component({
  selector: 'app-applicant-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, UserMenu],
  template: `
    <div class="dashboard">
      <aside class="sidebar">
        <a routerLink="/" class="brand">CodeNova Careers</a>
        <nav aria-label="Applicant">
          <a routerLink="/applicant" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Overview</a>
          <a routerLink="/applicant/jobs" routerLinkActive="active">Find Jobs</a>
          <a routerLink="/applicant/cvs" routerLinkActive="active">My CVs</a>
          <a routerLink="/applicant/analyses" routerLinkActive="active">Career Gap Analysis</a>
          <a routerLink="/applicant/roadmaps" routerLinkActive="active">Learning Roadmaps</a>
          <a routerLink="/applicant/applications" routerLinkActive="active">My Applications</a>
          <a routerLink="/applicant/profile" routerLinkActive="active">Profile</a>
        </nav>
      </aside>
      <div class="dashboard-body">
        <header class="dashboard-header"><app-user-menu /></header>
        <main class="dashboard-main"><router-outlet /></main>
      </div>
    </div>
  `,
})
export class ApplicantLayout {}
