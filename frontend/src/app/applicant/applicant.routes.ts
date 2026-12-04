import { Routes } from '@angular/router';
import { DevTools } from '../shared/dev-tools';

/** Applicant workspace pages, loaded on first visit. Route parameters bind to component inputs. */
export const applicantRoutes: Routes = [
  { path: '', loadComponent: () => import('./overview/overview-page').then((m) => m.OverviewPage), title: 'Dashboard' },
  { path: 'cvs', loadComponent: () => import('./cvs/cvs-page').then((m) => m.CvsPage), title: 'My CVs' },
  { path: 'analyses', loadComponent: () => import('./analyses/analyses-page').then((m) => m.AnalysesPage), title: 'Analyses' },
  {
    path: 'analyses/new',
    loadComponent: () => import('./analyses/new-analysis-page').then((m) => m.NewAnalysisPage),
    title: 'New analysis',
  },
  {
    path: 'analyses/:id',
    loadComponent: () => import('./analyses/analysis-page').then((m) => m.AnalysisPage),
    title: 'Analysis result',
  },
  { path: 'roadmaps', loadComponent: () => import('./roadmaps/roadmaps-page').then((m) => m.RoadmapsPage), title: 'Roadmaps' },
  {
    path: 'roadmaps/:id',
    loadComponent: () => import('./roadmaps/roadmap-page').then((m) => m.RoadmapPage),
    title: 'Learning roadmap',
  },
  { path: 'jobs', loadComponent: () => import('./jobs/find-jobs-page').then((m) => m.FindJobsPage), title: 'Find jobs' },
  {
    path: 'jobs/:id',
    loadComponent: () => import('../jobs/job-page').then((m) => m.PublicJobPage),
    data: { backLink: '/applicant/jobs' },
    title: 'Job details',
  },
  {
    path: 'applications',
    loadComponent: () => import('./applications/applications-page').then((m) => m.ApplicationsPage),
    title: 'My applications',
  },
  { path: 'profile', loadComponent: () => import('../account/profile-page').then((m) => m.ProfilePage), title: 'Profile' },
  { path: 'dev-tools', component: DevTools },
];
