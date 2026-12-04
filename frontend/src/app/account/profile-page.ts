import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { applyServerErrors } from '../core/form-errors';
import { ApiError, User } from '../core/models';
import { NotificationService } from '../core/notification.service';

const MAX_LINKS = 5;
const HTTP_URL = /^https?:\/\/\S+$/;

/**
 * Account details for both roles (PUT /me): name, title, phone and up to five links. Recruiters see these with each
 * application, so applicants are told what is shared.
 */
@Component({
  selector: 'app-profile-page',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Profile</h1>
        <p>{{ isApplicant() ? 'Companies you apply to see these details with your application.' : 'Your account details.' }}</p>
      </div>
    </header>

    <form class="card" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="identity">
        <span class="avatar" aria-hidden="true">{{ initials() }}</span>
        <div>
          <strong>{{ auth.user()?.email }}</strong>
          <small>{{ isApplicant() ? 'Applicant' : 'Recruiter' }} account · email cannot be changed</small>
        </div>
      </div>

      @if (formError(); as message) {
        <p class="form-error" role="alert">{{ message }}</p>
      }

      <div class="grid">
        <div class="field">
          <label for="name">Full name</label>
          <input id="name" type="text" formControlName="name" maxlength="100" autocomplete="name" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <p class="field-error">{{ form.controls.name.errors?.['server'] || 'Enter your name.' }}</p>
          }
        </div>
        <div class="field">
          <label for="title">{{ isApplicant() ? 'Headline' : 'Job title' }}</label>
          <input id="title" type="text" formControlName="title" maxlength="100" [placeholder]="isApplicant() ? 'Junior Backend Developer' : 'Talent Acquisition Lead'" />
        </div>
        <div class="field">
          <label for="phone">Phone</label>
          <input id="phone" type="tel" formControlName="phone" maxlength="30" autocomplete="tel" />
        </div>
      </div>

      <fieldset class="field">
        <legend>Links</legend>
        <p class="hint">Portfolio, GitHub or LinkedIn. Up to {{ maxLinks }}, each starting with http:// or https://</p>
        @for (control of links.controls; track control; let i = $index) {
          <div class="link-row">
            <label class="visually-hidden" [for]="'link-' + i">Link {{ i + 1 }}</label>
            <input [id]="'link-' + i" type="url" [formControl]="control" placeholder="https://" maxlength="300" />
            <button type="button" class="btn-ghost" (click)="removeLink(i)" [attr.aria-label]="'Remove link ' + (i + 1)"><span class="icon" aria-hidden="true">delete</span></button>
          </div>
          @if (control.touched && control.invalid) {
            <p class="field-error">{{ control.errors?.['server'] || 'Start with http:// or https://' }}</p>
          }
        }
        @if (links.length < maxLinks) {
          <button type="button" class="add" (click)="addLink()"><span class="icon" aria-hidden="true">add</span>Add link</button>
        }
      </fieldset>

      <div class="actions">
        <button type="submit" [disabled]="saving() || form.pristine">{{ saving() ? 'Saving...' : 'Save profile' }}</button>
      </div>
    </form>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }
    .page-header { margin: 0; }
    form { max-width: 820px; gap: 18px; }
    .identity { display: flex; align-items: center; gap: 14px; padding-bottom: 16px; border-bottom: 1px solid var(--line); }
    .avatar { display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; border-radius: 50%; background: var(--accent); color: var(--white); font-size: 20px; font-weight: 700; }
    .identity div { display: flex; flex-direction: column; gap: 2px; }
    .identity small { color: var(--muted); font-size: 12px; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .hint { margin: -4px 0 4px; color: var(--muted); font-size: 12px; }
    .link-row { display: flex; gap: 8px; align-items: center; }
    .add { width: fit-content; }
    .actions { display: flex; justify-content: flex-end; }
    @media (max-width: 800px) { .grid { grid-template-columns: 1fr; } }
  `,
})
export class ProfilePage {
  readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly maxLinks = MAX_LINKS;
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly isApplicant = computed(() => this.auth.user()?.role === 'APPLICANT');
  readonly initials = computed(() =>
    (this.auth.user()?.name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join(''),
  );

  readonly links = new FormArray<FormControl<string>>([]);
  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    title: [''],
    phone: [''],
    links: this.links,
  });

  constructor() {
    // Show the stored copy at once, then the server's copy unless the user has started editing.
    this.fill(this.auth.user());
    this.auth
      .refreshProfile()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (user) => {
          if (this.form.pristine) {
            this.fill(user);
          }
        },
        error: () => undefined, // The stored copy stays; saving reports any problem.
      });
  }

  private fill(user: User | null): void {
    if (!user) {
      return;
    }
    this.form.patchValue({ name: user.name, title: user.title ?? '', phone: user.phone ?? '' });
    this.links.clear();
    user.links.forEach((link) => this.links.push(this.linkControl(link)));
  }

  addLink(): void {
    this.links.push(this.linkControl(''));
    this.form.markAsDirty();
  }

  removeLink(index: number): void {
    this.links.removeAt(index);
    this.form.markAsDirty();
  }

  save(): void {
    this.formError.set(null);
    // Empty link boxes are ignored rather than rejected.
    for (let i = this.links.length - 1; i >= 0; i--) {
      if (!this.links.at(i).value.trim()) {
        this.links.removeAt(i);
      }
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.auth
      .updateProfile({ name: v.name.trim(), title: v.title.trim() || null, phone: v.phone.trim() || null, links: v.links.map((l) => l.trim()) })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.form.markAsPristine();
          this.notifications.info('Profile saved.');
        },
        error: (error: ApiError) => {
          this.saving.set(false);
          if (!applyServerErrors(this.form, error)) {
            this.formError.set(error.message);
          }
        },
      });
  }

  private linkControl(value: string): FormControl<string> {
    return this.fb.control(value, [Validators.pattern(HTTP_URL), Validators.maxLength(300)]);
  }
}
