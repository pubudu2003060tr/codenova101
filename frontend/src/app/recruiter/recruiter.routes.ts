import { Routes } from '@angular/router';
import { DevTools } from '../shared/dev-tools';

/** Recruiter workspace pages, loaded on first visit. Route and query parameters bind to component inputs. */
export const recruiterRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./overview/recruiter-overview-page').then((m) => m.RecruiterOverviewPage),
    title: 'Dashboard',
  },
  { path: 'company', loadComponent: () => import('./company/company-page').then((m) => m.CompanyPage), title: 'Company' },
  { path: 'jobs', loadComponent: () => import('./jobs/jobs-page').then((m) => m.JobsPage), title: 'Jobs' },
  { path: 'jobs/new', loadComponent: () => import('./jobs/job-editor-page').then((m) => m.JobEditorPage), title: 'New job' },
  { path: 'jobs/:id', loadComponent: () => import('./jobs/job-page').then((m) => m.JobPage), title: 'Job' },
  { path: 'jobs/:id/edit', loadComponent: () => import('./jobs/job-editor-page').then((m) => m.JobEditorPage), title: 'Edit job' },
  {
    path: 'jobs/:id/candidates',
    loadComponent: () => import('./candidates/candidates-page').then((m) => m.CandidatesPage),
    title: 'Candidates',
  },
  {
    path: 'jobs/:id/candidates/:evaluationId',
    loadComponent: () => import('./candidates/evaluation-page').then((m) => m.EvaluationPage),
    title: 'Candidate evaluation',
  },
  {
    path: 'jobs/:id/comparison',
    loadComponent: () => import('./comparison/comparison-page').then((m) => m.ComparisonPage),
    title: 'Compare candidates',
  },
  {
    path: 'jobs/:id/graph',
    loadComponent: () => import('./graph/graph-page').then((m) => m.GraphPage),
    title: 'Skill knowledge graph',
  },
  {
    path: 'jobs/:id/applications',
    loadComponent: () => import('./applications/applications-page').then((m) => m.RecruiterApplicationsPage),
    title: 'Applications',
  },
  { path: 'settings', loadComponent: () => import('../account/profile-page').then((m) => m.ProfilePage), title: 'Profile' },
  { path: 'dev-tools', component: DevTools },
];
