import { Routes } from '@angular/router';
import { DevTools } from '../shared/dev-tools';
import { PlaceholderPage } from '../shared/placeholder-page';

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
  // Later phases.
  { path: 'jobs', component: PlaceholderPage, data: { title: 'Find Jobs' } },
  { path: 'applications', component: PlaceholderPage, data: { title: 'My Applications' } },
  { path: 'profile', component: PlaceholderPage, data: { title: 'Profile' } },
  { path: 'dev-tools', component: DevTools },
];
