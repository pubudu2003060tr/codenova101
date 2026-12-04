import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AnalysisService } from '../../core/api/analysis.service';
import { applyServerErrors } from '../../core/form-errors';
import { ApiError, CreateAnalysisRequest } from '../../core/models';
import { CvPicker } from './cv-picker';

type TargetMode = 'custom' | 'published';

export const DESCRIPTION_MIN = 50;
export const DESCRIPTION_MAX = 20000;

/**
 * New gap analysis (Figma: "Applicant / New analysis"): pick a CV, then a published job or a pasted description.
 * Query parameters `cvId` and `jobId` preselect a CV or a published job.
 */
@Component({
  selector: 'app-new-analysis-page',
  imports: [ReactiveFormsModule, RouterLink, CvPicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>New gap analysis</h1>
        <p>Pick a CV, then a published job or your own job description</p>
      </div>
    </header>

    <div class="columns">
      <section class="card step" aria-labelledby="step-cv">
        <h2 id="step-cv">1. Your CV</h2>
        <app-cv-picker [(selectedId)]="selectedCvId" />
      </section>

      <section class="card step" aria-labelledby="step-job">
        <h2 id="step-job">2. Target job</h2>
        <div class="pill-choice" role="radiogroup" aria-label="Job source">
          <label><input type="radio" name="mode" value="published" [checked]="mode() === 'published'" (change)="mode.set('published')" /> Published job</label>
          <label><input type="radio" name="mode" value="custom" [checked]="mode() === 'custom'" (change)="mode.set('custom')" /> Paste description</label>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          @if (mode() === 'custom') {
            <ng-container formGroupName="customJob">
              <div class="field">
                <label for="job-title">Job title</label>
                <input id="job-title" type="text" formControlName="title" placeholder="Backend Engineer" maxlength="150" />
                @if (title.touched && title.invalid) {
                  <p class="field-error">{{ title.errors?.['server'] || 'Enter the job title (up to 150 characters).' }}</p>
                }
              </div>
              <div class="field">
                <label for="job-description">Job description</label>
                <textarea
                  id="job-description"
                  formControlName="description"
                  rows="8"
                  placeholder="Paste the full job description: responsibilities, required and preferred skills, experience."
                ></textarea>
                <div class="field-meta">
                  @if (description.touched && description.invalid) {
                    <p class="field-error">{{ description.errors?.['server'] || descriptionHint }}</p>
                  } @else {
                    <span class="muted">{{ descriptionHint }}</span>
                  }
                  <span class="muted">{{ description.value.length }} / {{ max }}</span>
                </div>
              </div>
            </ng-container>
          } @else if (jobId()) {
            <p class="selected-job">A published job is selected. Select <strong>Analyse my CV</strong> to compare your CV with it.</p>
          } @else {
            <p class="muted">Open a job from <a routerLink="/applicant/jobs">Browse jobs</a> and choose “Analyse my CV”, or paste a description instead.</p>
          }

          @if (errorMessage()) {
            <p class="form-error" role="alert">{{ errorMessage() }}</p>
          }
          <div>
            <button type="submit" [disabled]="submitting() || !canSubmit()">
              {{ submitting() ? 'Starting analysis...' : 'Analyse my CV' }}
            </button>
          </div>
          @if (!selectedCvId()) {
            <p class="muted hint">Upload or choose a CV first.</p>
          }
        </form>
      </section>
    </div>
  `,
  styles: `
    .columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 16px; align-items: start; }
    .step { display: flex; flex-direction: column; gap: 12px; }
    .step h2 { margin: 0; font-size: 18px; }
    .field-meta { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; }
    textarea { min-height: 180px; }
    .selected-job { margin: 0; padding: 14px; border-radius: 12px; background: var(--accent-soft); }
    .hint { margin: 0; font-size: 13px; }
  `,
})
export class NewAnalysisPage {
  private readonly analyses = inject(AnalysisService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** Query parameter: CV to preselect. */
  readonly cvId = input<string | undefined>();
  /** Query parameter: published job to analyse against. */
  readonly jobId = input<string | undefined>();

  readonly mode = signal<TargetMode>('custom');
  readonly selectedCvId = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly max = DESCRIPTION_MAX;
  readonly descriptionHint = `Between ${DESCRIPTION_MIN} and ${DESCRIPTION_MAX} characters.`;

  readonly form = this.fb.group({
    customJob: this.fb.group({
      title: ['', [Validators.required, Validators.maxLength(150)]],
      description: ['', [Validators.required, Validators.minLength(DESCRIPTION_MIN), Validators.maxLength(DESCRIPTION_MAX)]],
    }),
  });
  readonly title = this.form.controls.customJob.controls.title;
  readonly description = this.form.controls.customJob.controls.description;

  constructor() {
    effect(() => {
      const cvId = this.cvId();
      if (cvId) {
        this.selectedCvId.set(cvId);
      }
    });
    effect(() => {
      if (this.jobId()) {
        this.mode.set('published');
      }
    });
  }

  readonly canSubmit = computed(() => !!this.selectedCvId() && (this.mode() === 'custom' || !!this.jobId()));

  submit(): void {
    this.errorMessage.set(null);
    const cvId = this.selectedCvId();
    if (!cvId || this.submitting()) {
      return;
    }
    let request: CreateAnalysisRequest;
    if (this.mode() === 'custom') {
      if (this.form.invalid) {
        this.form.markAllAsTouched();
        return;
      }
      const { title, description } = this.form.getRawValue().customJob;
      request = { cvId, customJob: { title: title.trim(), description: description.trim() } };
    } else {
      const jobId = this.jobId();
      if (!jobId) {
        return;
      }
      request = { cvId, jobId };
    }

    this.submitting.set(true);
    this.analyses.create(request).subscribe({
      next: (analysis) => void this.router.navigate(['/applicant/analyses', analysis.id]),
      error: (error: ApiError) => {
        this.submitting.set(false);
        if (!applyServerErrors(this.form, error)) {
          this.errorMessage.set(error.message);
        }
      },
    });
  }
}
