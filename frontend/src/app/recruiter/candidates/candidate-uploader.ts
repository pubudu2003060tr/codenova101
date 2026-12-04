import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { EvaluationService } from '../../core/api/evaluation.service';
import { ApiError, Evaluation } from '../../core/models';
import { MAX_CV_BYTES } from '../../shared/file-upload';

const MAX_FILES = 10;
const ACCEPTED_EXTENSIONS = ['.pdf', '.txt'];

interface Rejected {
  fileName: string;
  message: string;
}

/**
 * Upload 1-10 candidate CVs for a job. Files are checked here first (type, size, empty); the server checks each one
 * again and may reject some (for example duplicates). Accepted evaluations are emitted at once.
 */
@Component({
  selector: 'app-candidate-uploader',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label
      class="drop-zone"
      [class.dragging]="dragging()"
      [class.busy]="busy()"
      (dragover)="onDragOver($event)"
      (dragleave)="dragging.set(false)"
      (drop)="onDrop($event)"
    >
      <input #picker type="file" multiple accept=".pdf,.txt,application/pdf,text/plain" (change)="onPick(picker)" [disabled]="busy()" />
      @if (busy()) {
        <span class="spinner" aria-hidden="true"></span>
        <strong>Uploading {{ uploading() }} {{ uploading() === 1 ? 'CV' : 'CVs' }}...</strong>
      } @else {
        <span class="icon" aria-hidden="true">upload_file</span>
        <strong>Drop up to {{ maxFiles }} CVs here</strong>
        <span class="hint">or click to choose · PDF or TXT, up to 5 MB each · each CV is evaluated on its own</span>
      }
    </label>

    @if (error(); as message) {
      <p class="form-error" role="alert">{{ message }}</p>
    }
    @if (accepted() > 0) {
      <p class="ok" role="status"><span class="icon" aria-hidden="true">check_circle</span>{{ accepted() }} {{ accepted() === 1 ? 'CV' : 'CVs' }} added. Evaluation has started.</p>
    }
    @if (rejected().length) {
      <div class="rejected" role="alert">
        <strong>{{ rejected().length }} {{ rejected().length === 1 ? 'file was' : 'files were' }} not added</strong>
        <ul>
          @for (file of rejected(); track $index) {
            <li><span class="name">{{ file.fileName }}</span> · {{ file.message }}</li>
          }
        </ul>
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .drop-zone {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 28px;
      border: 1px dashed var(--accent-mid);
      border-radius: 14px;
      background: var(--accent-soft);
      text-align: center;
      cursor: pointer;
      transition: border-color 0.15s, background-color 0.15s;
    }
    .drop-zone:hover, .drop-zone.dragging { border-color: var(--accent); }
    .drop-zone.dragging { background: #dfe5fc; }
    .drop-zone.busy { cursor: progress; }
    .drop-zone:has(input:focus-visible) { box-shadow: var(--focus-ring); }
    input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
    .icon { color: var(--accent); font-size: 26px; }
    strong { font-size: 15px; font-weight: 600; }
    .hint { color: var(--muted); font-size: 13px; }
    .ok { display: flex; align-items: center; gap: 6px; margin: 0; color: var(--accent); font-size: 13px; font-weight: 600; }
    .ok .icon { font-size: 18px; }
    .rejected { padding: 12px 14px; border: 1px solid var(--danger-border); border-radius: 14px; background: var(--danger-bg); }
    .rejected strong { font-size: 14px; }
    .rejected ul { margin: 6px 0 0; padding-left: 18px; font-size: 13px; color: var(--gray-700); }
    .name { font-weight: 600; overflow-wrap: anywhere; }
  `,
})
export class CandidateUploader {
  private readonly api = inject(EvaluationService);

  readonly jobId = input.required<string>();
  readonly uploaded = output<Evaluation[]>();

  readonly maxFiles = MAX_FILES;
  readonly busy = signal(false);
  readonly dragging = signal(false);
  readonly uploading = signal(0);
  readonly accepted = signal(0);
  readonly rejected = signal<Rejected[]>([]);
  readonly error = signal<string | null>(null);

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.busy()) {
      this.dragging.set(true);
    }
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    if (!this.busy() && event.dataTransfer) {
      this.send(Array.from(event.dataTransfer.files));
    }
  }

  onPick(picker: HTMLInputElement): void {
    const files = Array.from(picker.files ?? []);
    picker.value = ''; // Choosing the same files again still fires change.
    this.send(files);
  }

  private send(files: File[]): void {
    this.error.set(null);
    this.accepted.set(0);
    if (!files.length) {
      return;
    }
    if (files.length > MAX_FILES) {
      this.rejected.set([]);
      this.error.set(`Choose at most ${MAX_FILES} files at a time.`);
      return;
    }
    const local: Rejected[] = [];
    const valid = files.filter((file) => {
      const problem = checkFile(file);
      if (problem) {
        local.push({ fileName: file.name, message: problem });
      }
      return !problem;
    });
    this.rejected.set(local);
    if (!valid.length) {
      return;
    }

    this.busy.set(true);
    this.uploading.set(valid.length);
    this.api.upload(this.jobId(), valid).subscribe({
      next: (result) => {
        this.busy.set(false);
        this.accepted.set(result.accepted.length);
        this.rejected.set([...local, ...result.rejected]);
        if (result.accepted.length) {
          this.uploaded.emit(result.accepted);
        }
      },
      error: (error: ApiError) => {
        this.busy.set(false);
        this.error.set(error.message);
      },
    });
  }
}

function checkFile(file: File): string | null {
  const name = file.name.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
    return 'Only PDF and TXT files are supported.';
  }
  if (file.size > MAX_CV_BYTES) {
    return 'The file is larger than 5 MB.';
  }
  if (file.size === 0) {
    return 'The file is empty.';
  }
  return null;
}
