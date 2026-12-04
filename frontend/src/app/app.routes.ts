import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { Login } from './auth/login';
import { Register } from './auth/register';
import { guestGuard, roleGuard } from './core/guards';
import { ApplicantLayout } from './layouts/applicant-layout';
import { PublicLayout } from './layouts/public-layout';
import { RecruiterLayout } from './layouts/recruiter-layout';
import { Home } from './public/home';

export const routes: Routes = [
  // Separate log in and sign up pages per role (Figma: "Auth / ..."). Listed before the role areas, which need login.
  { path: 'applicant/login', component: Login, canActivate: [guestGuard], data: { role: 'APPLICANT' }, title: 'Applicant log in' },
  { path: 'applicant/register', component: Register, canActivate: [guestGuard], data: { role: 'APPLICANT' }, title: 'Create applicant account' },
  { path: 'recruiter/login', component: Login, canActivate: [guestGuard], data: { role: 'RECRUITER' }, title: 'Recruiter log in' },
  { path: 'recruiter/register', component: Register, canActivate: [guestGuard], data: { role: 'RECRUITER' }, title: 'Create recruiter account' },
  // Old addresses: /login and /register (with ?role=RECRUITER) open the matching page and keep the query.
  { path: 'login', redirectTo: ({ queryParams }) => roleRedirect('login', queryParams) },
  { path: 'register', redirectTo: ({ queryParams }) => roleRedirect('register', queryParams) },
  {
    path: 'applicant',
    component: ApplicantLayout,
    canActivate: [roleGuard('APPLICANT')],
    loadChildren: () => import('./applicant/applicant.routes').then((m) => m.applicantRoutes),
  },
  {
    path: 'recruiter',
    component: RecruiterLayout,
    canActivate: [roleGuard('RECRUITER')],
    loadChildren: () => import('./recruiter/recruiter.routes').then((m) => m.recruiterRoutes),
  },
  {
    path: '',
    component: PublicLayout,
    children: [
      // The landing page is for visitors; logged-in users go straight to their dashboard.
      { path: '', component: Home, pathMatch: 'full', canActivate: [guestGuard] },
      { path: 'jobs', loadComponent: () => import('./public/jobs-page').then((m) => m.JobsPage), title: 'Jobs' },
      { path: 'jobs/:id', loadComponent: () => import('./jobs/job-page').then((m) => m.PublicJobPage), title: 'Job details' },
      { path: 'companies', loadComponent: () => import('./public/companies-page').then((m) => m.CompaniesPage), title: 'Companies' },
      { path: 'companies/:id', loadComponent: () => import('./public/company-page').then((m) => m.CompanyPage), title: 'Company' },
      { path: '**', loadComponent: () => import('./public/not-found').then((m) => m.NotFound), title: 'Page not found' },
    ],
  },
];

function roleRedirect(page: 'login' | 'register', queryParams: Record<string, string>) {
  const { role, ...rest } = queryParams;
  const area = role === 'RECRUITER' ? 'recruiter' : 'applicant';
  return inject(Router).createUrlTree([`/${area}/${page}`], { queryParams: rest });
}
