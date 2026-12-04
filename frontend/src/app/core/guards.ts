import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { loginUrlFor } from '../auth/auth-copy';
import { AuthService } from './auth.service';
import { Role } from './models';

/** Allows only logged-in users. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.isLoggedIn()
    ? true
    : inject(Router).createUrlTree([loginUrlFor(state.url)], { queryParams: { returnUrl: state.url } });
};

/** Allows only the given role; others go to their own workspace or to login. */
export const roleGuard = (role: Role): CanActivateFn => (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isLoggedIn()) {
    return router.createUrlTree([loginUrlFor(state.url)], { queryParams: { returnUrl: state.url } });
  }
  return auth.user()?.role === role ? true : router.parseUrl(auth.homeUrl());
};

/** Keeps logged-in users away from the landing, login and register pages: they go to their dashboard. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? inject(Router).parseUrl(auth.homeUrl()) : true;
};
