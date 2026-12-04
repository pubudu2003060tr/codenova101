import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, from, map, of, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ApiError } from './models';
import { NotificationService } from './notification.service';
import { SKIP_ERROR_TOAST } from './http-context';

/** Kept here too so existing imports keep working. */
export { SKIP_ERROR_TOAST };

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
    catchError((response: HttpErrorResponse) =>
      errorBody(response).pipe(
        switchMap((body) => {
          const error = toApiError(response, body);
          const isAuthCall = request.url.startsWith('/api/auth/');

          if (response.status === 401 && !isAuthCall) {
            // Inside a workspace the user must log in again; on a public page the expired session just ends.
            const inWorkspace = isWorkspacePage(location.pathname);
            if (auth.isLoggedIn() && inWorkspace) {
              notifications.info('Your session has ended. Please log in again.');
            }
            auth.logout(inWorkspace);
          } else if (!isAuthCall && !request.context.get(SKIP_ERROR_TOAST)) {
            // Login and register show their own errors inside the form.
            notifications.error(error.message);
          }
          return throwError(() => error);
        }),
      ),
    ),
  );
};

/**
 * The error body. Requests made with `responseType: 'blob'` (such as opening a CV file) receive the backend's JSON
 * error as a Blob, so it is read and parsed here; a body that cannot be parsed becomes null.
 */
function errorBody(response: HttpErrorResponse): Observable<unknown> {
  const body: unknown = response.error;
  if (!(body instanceof Blob)) {
    return of(body);
  }
  return from(body.text()).pipe(
    map((text) => JSON.parse(text) as unknown),
    catchError(() => of(null)),
  );
}

export function toApiError(response: HttpErrorResponse, body: unknown = response.error): ApiError {
  if (isErrorBody(body)) {
    return { code: body.code, message: body.message, details: body.details ?? {} };
  }
  if (response.status === 0 || response.status === 502 || response.status === 503 || response.status === 504) {
    return { code: 'SERVER_UNREACHABLE', message: 'Cannot reach the server. Check that it is running and try again.', details: {} };
  }
  return { code: 'UNKNOWN_ERROR', message: 'Something went wrong. Please try again.', details: {} };
}

function isErrorBody(body: unknown): body is { code: string; message: string; details?: Record<string, string> } {
  const value = body as { code?: unknown; message?: unknown } | null;
  return !!value && typeof value === 'object' && typeof value.code === 'string' && typeof value.message === 'string';
}

/** Pages under /applicant or /recruiter that need a login (not their login and register pages). */
function isWorkspacePage(path: string): boolean {
  return /^\/(applicant|recruiter)(\/|$)/.test(path) && !/^\/(applicant|recruiter)\/(login|register)$/.test(path);
}
