import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RoadmapService } from '../../core/api/roadmap.service';
import { applyServerErrors } from '../../core/form-errors';
import { ApiError, Roadmap } from '../../core/models';

interface Timeframe {
  label: string;
  /** Number of weeks; null means a custom value. */
  weeks: number | null;
}

const TIMEFRAMES: Timeframe[] = [
  { label: '4 weeks', weeks: 4 },
  { label: '3 months', weeks: 12 },
  { label: '6 months', weeks: 26 },
  { label: 'Custom', weeks: null },
];

/** Asks for a timeframe and optional hours per week, then starts a roadmap for an analysis. */
@Component({
  selector: 'app-roadmap-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <fieldset class="timeframe">
        <legend>Timeframe</legend>
        <div class="pill-choice">
          @for (option of timeframes; track option.label) {
            <label>
              <input type="radio" name="timeframe" [checked]="selected() === option" (change)="choose(option)" />
              {{ option.label }}
            </label>
          }
        </div>
      </fieldset>

      <div class="inputs">
        @if (selected().weeks === null) {
          <div class="field">
            <label for="roadmap-weeks">Weeks</label>
            <input id="roadmap-weeks" type="number" formControlName="weeks" min="1" max="52" />
            @if (form.controls.weeks.touched && form.controls.weeks.invalid) {
              <p class="field-error">{{ form.controls.weeks.errors?.['server'] || 'Enter 1 to 52 weeks.' }}</p>
            }
          </div>
        }
        <div class="field">
          <label for="roadmap-hours">Hours per week <span class="muted">(optional)</span></label>
          <input id="roadmap-hours" type="number" formControlName="hoursPerWeek" min="1" max="80" placeholder="e.g. 8" />
          @if (form.controls.hoursPerWeek.touched && form.controls.hoursPerWeek.invalid) {
            <p class="field-error">{{ form.controls.hoursPerWeek.errors?.['server'] || 'Enter 1 to 80 hours, or leave it empty.' }}</p>
          }
        </div>
      </div>

      @if (errorMessage()) {
        <p class="form-error" role="alert">{{ errorMessage() }}</p>
      }
      <div>
        <button type="submit" [disabled]="submitting()">
          {{ submitting() ? 'Starting...' : 'Generate ' + weeksLabel() + ' roadmap' }}
        </button>
      </div>
    </form>
  `,
  styles: `
    .timeframe { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 12px; }
    .timeframe legend { float: left; margin-right: 4px; color: var(--muted); font-size: 13px; font-weight: 600; }
    .inputs { display: flex; flex-wrap: wrap; gap: 12px; }
    .inputs .field { width: 200px; }
  `,
})
export class RoadmapForm {
  private readonly roadmaps = inject(RoadmapService);

  readonly analysisId = input.required<string>();
  readonly created = output<Roadmap>();

  readonly timeframes = TIMEFRAMES;
  readonly selected = signal<Timeframe>(TIMEFRAMES[1]);
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = inject(FormBuilder).group({
    weeks: [12, [Validators.required, Validators.min(1), Validators.max(52)]],
    hoursPerWeek: [null as number | null, [Validators.min(1), Validators.max(80)]],
  });

  private readonly customWeeks = toSignal(this.form.controls.weeks.valueChanges, { initialValue: 12 });
  readonly weeksLabel = computed(() => {
    const weeks = this.selected().weeks ?? this.customWeeks();
    return weeks ? `${weeks}-week` : '';
  });

  choose(option: Timeframe): void {
    this.selected.set(option);
    if (option.weeks !== null) {
      this.form.controls.weeks.setValue(option.weeks);
    }
  }

  submit(): void {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.submitting()) {
      return;
    }
    const { weeks, hoursPerWeek } = this.form.getRawValue();
    this.submitting.set(true);
    this.roadmaps.create(this.analysisId(), { weeks: Number(weeks), hoursPerWeek: hoursPerWeek || null }).subscribe({
      next: (roadmap) => {
        this.submitting.set(false);
        this.created.emit(roadmap);
      },
      error: (error: ApiError) => {
        this.submitting.set(false);
        if (!applyServerErrors(this.form, error)) {
          this.errorMessage.set(error.message);
        }
      },
    });
  }
}
