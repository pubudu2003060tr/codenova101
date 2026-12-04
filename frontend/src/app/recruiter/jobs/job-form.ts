import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RecruiterJobService } from '../../core/api/recruiter-job.service';
import { applyServerErrors } from '../../core/form-errors';
import { ApiError, EmploymentType, Job, JobRequest } from '../../core/models';
import { TagInput } from '../../shared/tag-input';
import { EMPLOYMENT_TYPE_LABELS } from '../recruiter-labels';

const DESCRIPTION_MIN = 50;
const DESCRIPTION_MAX = 20000;

/**
 * Create or edit a job. Limits follow the job request in docs/api.md. Emits the saved job; the server starts
 * requirement extraction when the text is new or changed.
 */
@Component({
  selector: 'app-job-form',
  imports: [ReactiveFormsModule, TagInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      @if (formError(); as message) {
        <p class="form-error" role="alert">{{ message }}</p>
      }

      <section class="card">
        <h2>Role</h2>
        <div class="grid">
          <div class="field span-2">
            <label for="title">Job title</label>
            <input id="title" type="text" formControlName="title" maxlength="150" placeholder="Backend Engineer" />
            @if (form.controls.title.touched && form.controls.title.invalid) {
              <p class="field-error">{{ form.controls.title.errors?.['server'] || 'Enter the job title (up to 150 characters).' }}</p>
            }
          </div>
          <div class="field">
            <label for="employmentType">Employment type</label>
            <select id="employmentType" formControlName="employmentType">
              <option [ngValue]="null">Not specified</option>
              @for (type of employmentTypes; track type) {
                <option [ngValue]="type">{{ employmentLabels[type] }}</option>
              }
            </select>
          </div>
          <div class="field">
            <label for="location">Location</label>
            <input id="location" type="text" formControlName="location" maxlength="150" placeholder="Colombo · Hybrid" />
          </div>
          <div class="field">
            <label for="category">Category</label>
            <input id="category" type="text" formControlName="category" maxlength="100" placeholder="Engineering" />
          </div>
          <div class="field">
            <label for="deadline">Application deadline</label>
            <input id="deadline" type="date" formControlName="deadline" [min]="today" />
            @if (form.controls.deadline.touched && form.controls.deadline.invalid) {
              <p class="field-error">{{ form.controls.deadline.errors?.['server'] || 'Choose today or a later date.' }}</p>
            }
          </div>
        </div>
      </section>

      <section class="card">
        <h2>Description</h2>
        <p class="muted">Requirements are extracted from this text by AI. Skills you list below are always included.</p>
        <div class="field">
          <label for="description">Job description</label>
          <textarea id="description" formControlName="description" rows="10" [attr.maxlength]="descriptionMax"></textarea>
          <div class="counter-row">
            @if (form.controls.description.touched && form.controls.description.invalid) {
              <p class="field-error">{{ form.controls.description.errors?.['server'] || descriptionHint }}</p>
            } @else {
              <span></span>
            }
            <small class="muted">{{ form.controls.description.value.length }} / {{ descriptionMax }}</small>
          </div>
        </div>
        <div class="field">
          <label for="responsibilities">Responsibilities</label>
          <textarea id="responsibilities" formControlName="responsibilities" rows="4" maxlength="5000"></textarea>
        </div>
      </section>

      <section class="card">
        <h2>Requirements</h2>
        <div class="grid">
          <div class="field">
            <label for="requiredSkills">Required skills</label>
            <app-tag-input inputId="requiredSkills" formControlName="requiredSkills" placeholder="Java, Spring Boot..." />
          </div>
          <div class="field">
            <label for="preferredSkills">Preferred skills</label>
            <app-tag-input inputId="preferredSkills" formControlName="preferredSkills" placeholder="Docker, AWS..." />
          </div>
          <div class="field">
            <label for="qualifications">Qualifications</label>
            <textarea id="qualifications" formControlName="qualifications" rows="3" maxlength="2000" placeholder="BSc in Computer Science or similar"></textarea>
          </div>
          <div class="field">
            <label for="experience">Experience</label>
            <input id="experience" type="text" formControlName="experience" maxlength="200" placeholder="2+ years in backend development" />
          </div>
        </div>
      </section>

      <div class="actions">
        <ng-content />
        <button type="submit" [disabled]="saving()">{{ saving() ? 'Saving...' : submitLabel() }}</button>
      </div>
    </form>
  `,
  styles: `
    form { gap: 16px; }
    .card { display: flex; flex-direction: column; gap: 14px; }
    h2 { margin: 0; font-size: 18px; }
    .muted { margin: -8px 0 0; font-size: 13px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .span-2 { grid-column: 1 / -1; }
    .counter-row { display: flex; justify-content: space-between; gap: 12px; }
    .actions { display: flex; justify-content: flex-end; gap: 10px; }
    @media (max-width: 800px) { .grid { grid-template-columns: 1fr; } }
  `,
})
export class JobForm {
  private readonly api = inject(RecruiterJobService);

  /** The job to edit; leave out to create one. */
  readonly job = input<Job | null>(null);
  readonly submitLabel = input('Save job');
  readonly saved = output<Job>();

  readonly employmentTypes = Object.keys(EMPLOYMENT_TYPE_LABELS) as EmploymentType[];
  readonly employmentLabels = EMPLOYMENT_TYPE_LABELS;
  readonly descriptionMax = DESCRIPTION_MAX;
  readonly descriptionHint = `Paste the job description (${DESCRIPTION_MIN} to ${DESCRIPTION_MAX.toLocaleString()} characters).`;
  /** Local date as YYYY-MM-DD; the deadline must be today or later. */
  readonly today = localDate(new Date());

  readonly form = inject(FormBuilder).nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
    description: ['', [Validators.required, Validators.minLength(DESCRIPTION_MIN), Validators.maxLength(DESCRIPTION_MAX)]],
    responsibilities: [''],
    requiredSkills: [[] as string[]],
    preferredSkills: [[] as string[]],
    qualifications: [''],
    experience: [''],
    employmentType: [null as EmploymentType | null],
    location: [''],
    category: [''],
    deadline: [''],
  });

  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  constructor() {
    effect(() => {
      const job = this.job();
      if (job) {
        untracked(() => this.fill(job));
      }
    });
  }

  submit(): void {
    this.formError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const job = this.job();
    const request = this.request();
    this.saving.set(true);
    (job ? this.api.update(job.id, request) : this.api.create(request)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.form.markAsPristine();
        this.saved.emit(saved);
      },
      error: (error: ApiError) => {
        this.saving.set(false);
        if (!applyServerErrors(this.form, error)) {
          this.formError.set(error.message);
        }
      },
    });
  }

  private fill(job: Job): void {
    this.form.reset({
      title: job.title,
      description: job.description,
      responsibilities: job.responsibilities ?? '',
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
      qualifications: job.qualifications ?? '',
      experience: job.experience ?? '',
      employmentType: job.employmentType ?? null,
      location: job.location ?? '',
      category: job.category ?? '',
      deadline: job.deadline ?? '',
    });
  }

  /** Empty optional fields are sent as null. */
  private request(): JobRequest {
    const v = this.form.getRawValue();
    const orNull = (s: string) => s.trim() || null;
    return {
      title: v.title.trim(),
      description: v.description.trim(),
      responsibilities: orNull(v.responsibilities),
      requiredSkills: v.requiredSkills,
      preferredSkills: v.preferredSkills,
      qualifications: orNull(v.qualifications),
      experience: orNull(v.experience),
      employmentType: v.employmentType,
      location: orNull(v.location),
      category: orNull(v.category),
      deadline: v.deadline || null,
    };
  }
}

function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
