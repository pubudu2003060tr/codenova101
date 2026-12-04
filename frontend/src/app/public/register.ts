import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { applyServerErrors } from '../core/form-errors';
import { ApiError, Role } from '../core/models';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-page">
      <section class="auth-card">
        <a routerLink="/" class="wordmark">codenova</a>
        <h1>Create your account</h1>
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <fieldset class="pill-choice">
            <legend class="visually-hidden">Account type</legend>
            <label><input type="radio" formControlName="role" value="APPLICANT" /> Applicant</label>
            <label><input type="radio" formControlName="role" value="RECRUITER" /> Recruiter</label>
          </fieldset>
          <div class="field">
            <label for="name">Name</label>
            <input id="name" type="text" formControlName="name" autocomplete="name" placeholder="Alex Perera" />
            @if (form.controls.name.touched && form.controls.name.invalid) {
              <p class="field-error">{{ form.controls.name.errors?.['server'] || 'Enter your name.' }}</p>
            }
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" type="email" formControlName="email" autocomplete="email" placeholder="you@example.com" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="field-error">{{ form.controls.email.errors?.['server'] || 'Enter a valid email address.' }}</p>
            }
          </div>
          <div class="field">
            <label for="password">Password</label>
            <input id="password" type="password" formControlName="password" autocomplete="new-password" placeholder="At least 8 characters" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="field-error">{{ form.controls.password.errors?.['server'] || 'Use at least 8 characters.' }}</p>
            }
          </div>
          @if (errorMessage()) {
            <p class="form-error" role="alert">{{ errorMessage() }}</p>
          }
          <button type="submit" [disabled]="submitting()">{{ submitting() ? 'Creating account...' : 'Sign up' }}</button>
        </form>
        <p class="auth-footer">Already have an account? <a routerLink="/login">Log in</a></p>
      </section>
    </div>
  `,
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({
    role: [initialRole(inject(ActivatedRoute)), [Validators.required]],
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
    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => void this.router.navigateByUrl(this.auth.homeUrl()),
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

function initialRole(route: ActivatedRoute): Role {
  return route.snapshot.queryParamMap.get('role') === 'RECRUITER' ? 'RECRUITER' : 'APPLICANT';
}
