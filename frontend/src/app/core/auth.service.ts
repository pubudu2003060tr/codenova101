import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { SKIP_ERROR_TOAST } from './http-context';
import { AuthResponse, Role, User } from './models';

const TOKEN_KEY = 'codenova.token';
const USER_KEY = 'codenova.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  readonly user = signal<User | null>(readStoredUser());
  readonly isLoggedIn = computed(() => this.token() !== null && this.user() !== null);

  register(data: { name: string; email: string; password: string; role: Role }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/register', data).pipe(tap((r) => this.store(r)));
  }

  login(data: { email: string; password: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', data).pipe(tap((r) => this.store(r)));
  }

  /** Loads the current profile (it may have been changed on another device) and stores it. */
  refreshProfile(): Observable<User> {
    return this.http
      .get<User>('/api/me', { context: new HttpContext().set(SKIP_ERROR_TOAST, true) })
      .pipe(tap((user) => this.setUser(user)));
  }

  updateProfile(data: { name: string; title: string | null; phone: string | null; links: string[] }): Observable<User> {
    // The profile form shows the error itself.
    return this.http
      .put<User>('/api/me', data, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) })
      .pipe(tap((user) => this.setUser(user)));
  }

  /**
   * Reloads the user from the server (GET /me) when a session is stored, so a changed profile shows and an expired
   * token logs out at once (the error interceptor handles 401). Other errors keep the stored user quietly.
   */
  refreshUser(): void {
    if (!this.token()) {
      return;
    }
    this.http
      .get<User>('/api/me', { context: new HttpContext().set(SKIP_ERROR_TOAST, true) })
      .subscribe({ next: (user) => this.setUser(user), error: () => undefined });
  }

  /** Clears the session. Safe to call more than once. */
  logout(redirect = true): void {
    const role = this.user()?.role;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.token.set(null);
    this.user.set(null);
    if (redirect) {
      void this.router.navigateByUrl(role === 'RECRUITER' ? '/recruiter/login' : '/applicant/login');
    }
  }

  /** The start page of the logged-in user's workspace. */
  homeUrl(): string {
    const role = this.user()?.role;
    return role === 'RECRUITER' ? '/recruiter' : role === 'APPLICANT' ? '/applicant' : '/';
  }

  private store(response: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, response.token);
    this.token.set(response.token);
    this.setUser(response.user);
  }

  private setUser(user: User): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.user.set(user);
  }
}

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}
