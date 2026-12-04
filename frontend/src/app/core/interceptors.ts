import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ApiError } from './models';
import { NotificationService } from './notification.service';

/** Set to true on a request whose errors the calling page shows itself. */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

/** Adds the bearer token to API requests. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(AuthService).token();
  if (token && request.url.startsWith('/api')) {
    request = request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
  return next(request);
};

/** Turns every failed request into an ApiError, shows its message and ends the session on 401. */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const notifications = inject(NotificationService);

  return next(request).pipe(
    catchError((response: HttpErrorResponse) => {
      const error = toApiError(response);
      const isAuthCall = request.url.startsWith('/api/auth/');

      if (response.status === 401 && !isAuthCall) {
        if (auth.isLoggedIn()) {
          notifications.info('Your session has ended. Please log in again.');
        }
        auth.logout();
      } else if (!isAuthCall && !request.context.get(SKIP_ERROR_TOAST)) {
        // Login and register show their own errors inside the form.
        notifications.error(error.message);
      }
      return throwError(() => error);
    }),
  );
};

export function toApiError(response: HttpErrorResponse): ApiError {
  const body = response.error;
  if (body && typeof body === 'object' && typeof body.code === 'string' && typeof body.message === 'string') {
    return { code: body.code, message: body.message, details: body.details ?? {} };
  }
  if (response.status === 0 || response.status === 502 || response.status === 503 || response.status === 504) {
    return { code: 'SERVER_UNREACHABLE', message: 'Cannot reach the server. Check that it is running and try again.', details: {} };
  }
  return { code: 'UNKNOWN_ERROR', message: 'Something went wrong. Please try again.', details: {} };
}
