import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';

export const MAX_CV_BYTES = 5 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = ['.pdf', '.txt'];

/**
 * Drag and drop or pick a CV file (Figma: drop zone on "New gap analysis"). Checks type and size before emitting
 * `fileSelected`; the parent uploads it and passes any server error back through `error`.
 */
@Component({
  selector: 'app-file-upload',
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
      <input #picker type="file" accept=".pdf,.txt,application/pdf,text/plain" (change)="onPick(picker)" [disabled]="busy()" />
      @if (busy()) {
        <span class="spinner" aria-hidden="true"></span>
        <strong>Uploading...</strong>
      } @else {
        <span class="icon" aria-hidden="true">upload_file</span>
        <strong>Drop a PDF or TXT file here</strong>
        <span class="hint">or click to choose · text-based, up to 5 MB</span>
      }
    </label>
    @if (shownError(); as message) {
      <div class="upload-error" role="alert">
        <div>
          <strong>We could not use this file</strong>
          <span>{{ message }}</span>
        </div>
        <button type="button" (click)="choose()">Choose another file</button>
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
    .upload-error {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px;
      border: 1px solid var(--danger-border);
      border-radius: 14px;
      background: var(--danger-bg);
    }
    .upload-error div { display: flex; flex-direction: column; gap: 2px; }
    .upload-error strong { font-size: 14px; }
    .upload-error span { color: var(--gray-700); font-size: 13px; }
  `,
})
export class FileUpload {
  /** True while the parent is uploading. */
  readonly busy = input(false);
  /** Error message from the server, shown under the drop zone. */
  readonly error = input<string | null>(null);
  readonly fileSelected = output<File>();

  readonly dragging = signal(false);
  private readonly localError = signal<string | null>(null);
  private readonly picker = viewChild.required<ElementRef<HTMLInputElement>>('picker');

  /** A local check failure wins over the last server error. */
  readonly shownError = computed(() => this.localError() ?? this.error());

  choose(): void {
    this.picker().nativeElement.click();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.busy()) {
      this.dragging.set(true);
    }
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files.item(0);
    if (file && !this.busy()) {
      this.accept(file);
    }
  }

  onPick(input: HTMLInputElement): void {
    const file = input.files?.item(0);
    input.value = ''; // Choosing the same file again still fires change.
    if (file) {
      this.accept(file);
    }
  }

  private accept(file: File): void {
    const name = file.name.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
      this.localError.set('Only PDF and TXT files are supported.');
    } else if (file.size > MAX_CV_BYTES) {
      this.localError.set('The file is larger than 5 MB.');
    } else if (file.size === 0) {
      this.localError.set('The file is empty.');
    } else {
      this.localError.set(null);
      this.fileSelected.emit(file);
    }
  }
}
