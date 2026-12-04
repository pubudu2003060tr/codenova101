import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { applyServerErrors } from '../core/form-errors';
import { ApiError } from '../core/models';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <section class="auth-card">
        <a routerLink="/" class="wordmark">codenova</a>
        <h1>Welcome back</h1>
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" type="email" formControlName="email" autocomplete="email" placeholder="you@example.com" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="field-error">{{ form.controls.email.errors?.['server'] || 'Enter a valid email address.' }}</p>
            }
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input id="password" type="password" formControlName="password" autocomplete="current-password" placeholder="••••••••" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="field-error">{{ form.controls.password.errors?.['server'] || 'Enter your password.' }}</p>
            }
          </div>
          @if (errorMessage()) {
            <p class="form-error" role="alert">{{ errorMessage() }}</p>
          }
          <button type="submit" [disabled]="submitting()">{{ submitting() ? 'Logging in...' : 'Log in' }}</button>
        </form>
        <p class="auth-footer">Don't have an account? <a routerLink="/register">Sign up</a></p>
      </section>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  submit(): void {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => void this.router.navigateByUrl(this.destination()),
      error: (error: ApiError) => {
        this.submitting.set(false);
        if (!applyServerErrors(this.form, error)) {
          this.errorMessage.set(error.message);
        }
      },
    });
  }

  /** Returns to the page the user wanted, but only inside their own workspace. */
  private destination(): string {
    const home = this.auth.homeUrl();
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    return returnUrl && returnUrl.startsWith(home) ? returnUrl : home;
  }
}
