import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards';
import { ApplicantLayout } from './layouts/applicant-layout';
import { PublicLayout } from './layouts/public-layout';
import { RecruiterLayout } from './layouts/recruiter-layout';
import { Home } from './public/home';
import { Login } from './public/login';
import { Register } from './public/register';
import { PlaceholderPage } from './shared/placeholder-page';

// Pages that are not built yet use PlaceholderPage. Replace `component` when the real page exists.
export const routes: Routes = [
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
