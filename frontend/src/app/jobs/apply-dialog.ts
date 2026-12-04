import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { ApplicationService } from '../core/api/application.service';
import { Application, ApiError, Job } from '../core/models';
import { CvPicker } from '../shared/cv-picker';

/**
 * Choose or upload a CV and apply (native <dialog>). Applying shares the chosen CV with the company and starts its
 * evaluation. ALREADY_APPLIED is treated as success so a double click does not show an error.
 */
@Component({
  selector: 'app-apply-dialog',
  imports: [CvPicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog (cancel)="$event.preventDefault(); close()" aria-labelledby="apply-title">
      <header>
        <h2 id="apply-title">Apply for {{ job().title }}</h2>
        <button type="button" class="btn-ghost close" (click)="close()" aria-label="Close"><span class="icon" aria-hidden="true">close</span></button>
      </header>
      <p class="muted">{{ job().company?.name }} will see the CV you choose. You can track the status in My applications.</p>
      @if (open()) {
        <app-cv-picker [(selectedId)]="cvId" [readyOnly]="true" />
      }
      @if (waiting()) {
        <p class="status status-pending" role="status"><span class="spinner" aria-hidden="true"></span>This CV is still being read. You can send it when it is ready.</p>
      }
      @if (error(); as message) {
        <p class="form-error" role="alert">{{ message }}</p>
      }
      <div class="actions">
        <button type="button" (click)="close()" [disabled]="busy()">Cancel</button>
        <button type="button" class="btn-primary" (click)="apply()" [disabled]="!ready() || busy()">
          {{ busy() ? 'Sending...' : 'Send application' }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(620px, calc(100vw - 32px));
      max-height: calc(100vh - 48px);
      padding: 28px;
      border: 0;
      border-radius: var(--radius-lg);
      background: var(--canvas);
      color: var(--ink);
      box-shadow: var(--shadow-lg);
    }
    dialog[open] { display: flex; flex-direction: column; gap: 16px; }
    dialog::backdrop { background: rgb(14 15 26 / 0.4); }
    header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    h2 { margin: 0; font-size: 22px; }
    .close { min-height: 36px; padding: 0 8px; }
    .muted { margin: -8px 0 0; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; }
  `,
})
export class ApplyDialog {
  private readonly api = inject(ApplicationService);

  readonly job = input.required<Job>();
  readonly open = input(false);
  readonly applied = output<Application | null>();
  readonly closed = output<void>();
  /** The job stopped accepting applications (JOB_CLOSED or NOT_FOUND). */
  readonly jobUnavailable = output<void>();

  readonly cvId = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly picker = viewChild(CvPicker);
  /** Only a CV that finished reading can be sent; the backend would answer NOT_READY. */
  readonly ready = computed(() => this.picker()?.selected()?.status === 'COMPLETED');
  readonly waiting = computed(() => {
    const status = this.picker()?.selected()?.status;
    return status === 'PENDING' || status === 'PROCESSING';
  });

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.open() && !element.open) {
        this.error.set(null);
        element.showModal();
      } else if (!this.open() && element.open) {
        element.close();
      }
    });
  }

  close(): void {
    if (!this.busy()) {
      this.closed.emit();
    }
  }

  apply(): void {
    const cvId = this.cvId();
    if (!cvId || !this.ready() || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.api.apply(this.job().id, cvId).subscribe({
      next: (application) => {
        this.busy.set(false);
        this.applied.emit(application);
      },
      error: (error: ApiError) => {
        this.busy.set(false);
        if (error.code === 'ALREADY_APPLIED') {
          this.applied.emit(null); // The panel reloads the existing application.
        } else if (error.code === 'NOT_READY') {
          this.error.set('This CV is still being read or could not be read. Wait for it to finish or choose another one.');
        } else if (error.code === 'JOB_CLOSED' || error.code === 'NOT_FOUND') {
          this.error.set(error.message);
          this.jobUnavailable.emit();
        } else {
          this.error.set(error.message);
        }
      },
    });
  }
}
