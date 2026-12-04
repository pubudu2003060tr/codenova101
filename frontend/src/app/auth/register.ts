import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { applyServerErrors } from '../core/form-errors';
import { ApiError, Role } from '../core/models';
import { AUTH_COPY } from './auth-copy';
import { safeReturnUrl } from './return-url';
import { AuthShell } from './auth-shell';

/**
 * Sign up (Figma: "Auth / Applicant sign up" at /applicant/register and "Auth / Recruiter sign up" at
 * /recruiter/register). The role comes from the address, so there is no account-type choice on the form.
 */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, AuthShell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = copy();
    <app-auth-shell [copy]="c">
      <h1 id="auth-title">{{ c.registerTitle }}</h1>
      <p class="auth-lead">{{ c.registerText }}</p>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="field">
          <label for="name">Name</label>
          <input id="name" type="text" formControlName="name" autocomplete="name" [placeholder]="c.namePlaceholder" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <p class="field-error">{{ form.controls.name.errors?.['server'] || 'Enter your name.' }}</p>
          }
        </div>
        <div class="field">
          <label for="email">{{ c.emailLabel }}</label>
          <input id="email" type="email" formControlName="email" autocomplete="email" [placeholder]="c.emailPlaceholder" />
          @if (form.controls.email.touched && form.controls.email.invalid) {
            <p class="field-error">{{ form.controls.email.errors?.['server'] || 'Enter a valid email address.' }}</p>
          }
        </div>
        <div class="field">
          <label for="password">Password</label>
          <div class="password-field">
            <input id="password" [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" placeholder="At least 8 characters" />
            <button
              type="button"
              class="password-toggle"
              (click)="showPassword.set(!showPassword())"
              [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
              [attr.aria-pressed]="showPassword()"
              aria-controls="password"
            >
              <span class="icon" aria-hidden="true">{{ showPassword() ? 'visibility_off' : 'visibility' }}</span>
            </button>
          </div>
          @if (form.controls.password.touched && form.controls.password.invalid) {
            <p class="field-error">{{ form.controls.password.errors?.['server'] || 'Use 8 to 72 characters.' }}</p>
          }
        </div>
        @if (errorMessage()) {
          <p class="form-error" role="alert">{{ errorMessage() }}</p>
        }
        <button type="submit" [disabled]="submitting()">{{ submitting() ? 'Creating account...' : 'Sign up' }}</button>
      </form>
      <p class="auth-footer">Already have an account? <a [routerLink]="c.loginUrl" queryParamsHandling="preserve">Log in</a></p>
      <hr />
      <p class="auth-footer">{{ c.otherQuestion }}</p>
      <a class="btn btn-block" [routerLink]="c.otherRegisterUrl">{{ c.otherRegisterText }}</a>
    </app-auth-shell>
  `,
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Route data: the account type to create. */
  readonly role = input<Role>('APPLICANT');
  readonly copy = computed(() => AUTH_COPY[this.role()]);

  readonly submitting = signal(false);
  /** Shows the password as plain text while true (eye button). */
  readonly showPassword = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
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
    this.auth.register({ ...this.form.getRawValue(), role: this.role() }).subscribe({
      // A new recruiter starts by adding the company profile; an applicant returns to the job they came from.
      next: () =>
        void this.router.navigateByUrl(
          this.role() === 'RECRUITER'
            ? '/recruiter/company'
            : safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'), this.auth.homeUrl()),
        ),
      error: (error: ApiError) => {
        this.submitting.set(false);
        if (error.code === 'EMAIL_TAKEN') {
          this.form.controls.email.setErrors({ server: error.message });
          this.form.controls.email.markAsTouched();
        } else if (!applyServerErrors(this.form, error)) {
          this.errorMessage.set(error.message);
        }
      },
    });
  }
}
