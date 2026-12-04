import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CompanyService } from '../../core/api/company.service';
import { applyServerErrors } from '../../core/form-errors';
import { ApiError, Company, CompanyRequest } from '../../core/models';
import { NotificationService } from '../../core/notification.service';

const HTTP_URL = /^https?:\/\/.+/;

/** Company profile. It does not exist until the first save, and a job needs it. */
@Component({
  selector: 'app-company-page',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Company</h1>
        <p>{{ exists() ? 'Shown with every job you publish.' : 'Create your company profile before you post a job.' }}</p>
      </div>
      @if (exists()) {
        <a class="btn" routerLink="/recruiter/jobs">Go to jobs</a>
      }
    </header>

    @if (loading()) {
      <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>Loading...</p>
    } @else if (loadError(); as error) {
      <div class="status status-failed" role="alert">
        <div class="status-text"><strong>Could not load your company</strong><span>{{ error.message }}</span></div>
        <button type="button" class="btn-primary" (click)="load()">Try again</button>
      </div>
    } @else {
      <form class="card" [formGroup]="form" (ngSubmit)="save()" novalidate>
        @if (formError(); as message) {
          <p class="form-error" role="alert">{{ message }}</p>
        }
        <div class="grid">
          <div class="field span-2">
            <label for="name">Company name</label>
            <input id="name" type="text" formControlName="name" maxlength="150" autocomplete="organization" />
            @if (form.controls.name.touched && form.controls.name.invalid) {
              <p class="field-error">{{ form.controls.name.errors?.['server'] || 'Enter the company name.' }}</p>
            }
          </div>
          <div class="field">
            <label for="industry">Industry</label>
            <input id="industry" type="text" formControlName="industry" maxlength="100" placeholder="Software" />
          </div>
          <div class="field">
            <label for="location">Location</label>
            <input id="location" type="text" formControlName="location" maxlength="150" placeholder="Colombo, Sri Lanka" />
          </div>
          <div class="field">
            <label for="website">Website</label>
            <input id="website" type="url" formControlName="website" maxlength="300" placeholder="https://" />
            @if (form.controls.website.touched && form.controls.website.invalid) {
              <p class="field-error">{{ form.controls.website.errors?.['server'] || 'Start with http:// or https://' }}</p>
            }
          </div>
          <div class="field">
            <label for="contactEmail">Contact email</label>
            <input id="contactEmail" type="email" formControlName="contactEmail" maxlength="200" />
            @if (form.controls.contactEmail.touched && form.controls.contactEmail.invalid) {
              <p class="field-error">{{ form.controls.contactEmail.errors?.['server'] || 'Enter a valid email address.' }}</p>
            }
          </div>
          <div class="field span-2">
            <label for="logoUrl">Logo URL</label>
            <div class="logo-row">
              @if (logoPreview(); as src) {
                <img [src]="src" alt="" width="48" height="48" (error)="logoPreview.set(null)" />
              }
              <input id="logoUrl" type="url" formControlName="logoUrl" maxlength="500" placeholder="https://" (blur)="previewLogo()" />
            </div>
            @if (form.controls.logoUrl.touched && form.controls.logoUrl.invalid) {
              <p class="field-error">{{ form.controls.logoUrl.errors?.['server'] || 'Start with http:// or https://' }}</p>
            }
          </div>
          <div class="field span-2">
            <label for="description">About the company</label>
            <textarea id="description" formControlName="description" maxlength="3000" rows="5"></textarea>
          </div>
        </div>
        <div class="actions">
          <button type="submit" [disabled]="saving()">{{ saving() ? 'Saving...' : exists() ? 'Save changes' : 'Create company' }}</button>
        </div>
      </form>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    form { max-width: 880px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .span-2 { grid-column: 1 / -1; }
    .logo-row { display: flex; align-items: center; gap: 12px; }
    .logo-row img { width: 48px; height: 48px; border-radius: 12px; object-fit: cover; border: 1px solid var(--line); }
    .actions { display: flex; justify-content: flex-end; }
    @media (max-width: 700px) { .grid { grid-template-columns: 1fr; } }
  `,
})
export class CompanyPage {
  private readonly api = inject(CompanyService);
  private readonly notifications = inject(NotificationService);

  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    industry: [''],
    location: [''],
    website: ['', Validators.pattern(HTTP_URL)],
    contactEmail: ['', Validators.email],
    logoUrl: ['', Validators.pattern(HTTP_URL)],
    description: [''],
  });

  readonly loading = signal(true);
  readonly loadError = signal<ApiError | null>(null);
  readonly exists = signal(false);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly logoPreview = signal<string | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.get().subscribe({
      next: (company) => {
        this.fill(company);
        this.loading.set(false);
      },
      error: (error: ApiError) => {
        // 404 means "not created yet": show the empty form.
        if (error.code !== 'NOT_FOUND') {
          this.loadError.set(error);
        }
        this.loading.set(false);
      },
    });
  }

  previewLogo(): void {
    const url = this.form.controls.logoUrl.value.trim();
    this.logoPreview.set(this.form.controls.logoUrl.valid && url ? url : null);
  }

  save(): void {
    this.formError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.save(this.request()).subscribe({
      next: (company) => {
        const created = !this.exists();
        this.fill(company);
        this.saving.set(false);
        this.notifications.info(created ? 'Company created. You can post jobs now.' : 'Company saved.');
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        if (!applyServerErrors(this.form, error)) {
          this.formError.set(error.message);
        }
      },
    });
  }

  private fill(company: Company): void {
    this.exists.set(true);
    this.form.reset({
      name: company.name,
      industry: company.industry ?? '',
      location: company.location ?? '',
      website: company.website ?? '',
      contactEmail: company.contactEmail ?? '',
      logoUrl: company.logoUrl ?? '',
      description: company.description ?? '',
    });
    this.previewLogo();
  }

  /** Empty optional fields are sent as null. */
  private request(): CompanyRequest {
    const v = this.form.getRawValue();
    const orNull = (s: string) => s.trim() || null;
    return {
      name: v.name.trim(),
      industry: orNull(v.industry),
      location: orNull(v.location),
      website: orNull(v.website),
      contactEmail: orNull(v.contactEmail),
      logoUrl: orNull(v.logoUrl),
      description: orNull(v.description),
    };
  }
}
