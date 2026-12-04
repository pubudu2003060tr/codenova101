import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards';
import { ApplicantLayout } from './layouts/applicant-layout';
import { PublicLayout } from './layouts/public-layout';
import { RecruiterLayout } from './layouts/recruiter-layout';
import { Home } from './public/home';
import { Login } from './public/login';
import { Register } from './public/register';
import { DevTools } from './shared/dev-tools';
import { PlaceholderPage } from './shared/placeholder-page';

// Pages that are not built yet use PlaceholderPage. Replace `component` when the real page exists.
export const routes: Routes = [
  {
    path: 'applicant',
    component: ApplicantLayout,
    canActivate: [roleGuard('APPLICANT')],
    children: [
      { path: '', component: PlaceholderPage, data: { title: 'Overview' } },
      { path: 'jobs', component: PlaceholderPage, data: { title: 'Find Jobs' } },
      { path: 'cvs', component: PlaceholderPage, data: { title: 'My CVs' } },
      { path: 'analyses', component: PlaceholderPage, data: { title: 'Career Gap Analysis' } },
      { path: 'analyses/new', component: PlaceholderPage, data: { title: 'New Analysis' } },
      { path: 'analyses/:id', component: PlaceholderPage, data: { title: 'Analysis Result' } },
      { path: 'roadmaps', component: PlaceholderPage, data: { title: 'Learning Roadmaps' } },
      { path: 'roadmaps/:id', component: PlaceholderPage, data: { title: 'Learning Roadmap' } },
      { path: 'applications', component: PlaceholderPage, data: { title: 'My Applications' } },
      { path: 'profile', component: PlaceholderPage, data: { title: 'Profile' } },
      { path: 'dev-tools', component: DevTools },
    ],
  },
  {
    path: 'recruiter',
    component: RecruiterLayout,
    canActivate: [roleGuard('RECRUITER')],
    children: [
      { path: '', component: PlaceholderPage, data: { title: 'Overview' } },
      { path: 'company', component: PlaceholderPage, data: { title: 'Company Profile' } },
      { path: 'jobs', component: PlaceholderPage, data: { title: 'Job Vacancies' } },
      { path: 'jobs/new', component: PlaceholderPage, data: { title: 'New Job' } },
      { path: 'jobs/:id', component: PlaceholderPage, data: { title: 'Job' } },
      { path: 'jobs/:id/applications', component: PlaceholderPage, data: { title: 'Applications' } },
      { path: 'jobs/:id/candidates', component: PlaceholderPage, data: { title: 'Candidate Evaluation' } },
      { path: 'jobs/:id/comparison', component: PlaceholderPage, data: { title: 'Candidate Comparison' } },
      { path: 'jobs/:id/graph', component: PlaceholderPage, data: { title: 'Skill Knowledge Graph' } },
      { path: 'settings', component: PlaceholderPage, data: { title: 'Settings' } },
      { path: 'dev-tools', component: DevTools },
    ],
  },
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Home, pathMatch: 'full' },
      { path: 'jobs', component: PlaceholderPage, data: { title: 'Jobs' } },
      { path: 'jobs/:id', component: PlaceholderPage, data: { title: 'Job Details' } },
      { path: 'companies/:id', component: PlaceholderPage, data: { title: 'Company' } },
      { path: 'login', component: Login, canActivate: [guestGuard] },
      { path: 'register', component: Register, canActivate: [guestGuard] },
      { path: '**', component: PlaceholderPage, data: { title: 'Page not found' } },
    ],
  },
];
