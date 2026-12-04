import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { applyServerErrors } from '../core/form-errors';
import { ApiError, Role } from '../core/models';
import { AUTH_COPY } from './auth-copy';
import { AuthShell } from './auth-shell';

/**
 * Log in (Figma: "Auth / Applicant log in" at /applicant/login and "Auth / Recruiter log in" at /recruiter/login).
 * The role comes from route data and only changes the text; any account can log in on either page and lands in its
 * own workspace.
 */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthShell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = copy();
    <app-auth-shell [copy]="c">
      <h1 id="auth-title">{{ c.loginTitle }}</h1>
      <p class="auth-lead">{{ c.loginText }}</p>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="field">
          <label for="email">{{ c.emailLabel }}</label>
          <input id="email" type="email" formControlName="email" autocomplete="email" [placeholder]="c.emailPlaceholder" />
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
      <p class="auth-footer">New here? <a [routerLink]="c.registerUrl">{{ c.createLinkText }}</a></p>
      <hr />
      <p class="auth-footer">{{ c.otherQuestion }}</p>
      <a class="btn btn-block" [routerLink]="c.otherLoginUrl" queryParamsHandling="preserve">{{ c.otherLoginText }}</a>
    </app-auth-shell>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Route data: which audience the page speaks to. */
  readonly role = input<Role>('APPLICANT');
  readonly copy = computed(() => AUTH_COPY[this.role()]);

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

  /** Returns to the page the user wanted: inside their own workspace, or a public job or company page. */
  private destination(): string {
    const home = this.auth.homeUrl();
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const allowed = [home, '/jobs/', '/companies/'];
    return returnUrl && !returnUrl.startsWith('//') && allowed.some((prefix) => returnUrl.startsWith(prefix)) ? returnUrl : home;
  }
}
