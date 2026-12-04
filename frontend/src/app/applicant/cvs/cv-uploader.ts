import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { CvService } from '../../core/api/cv.service';
import { ApiError, Cv } from '../../core/models';
import { FileUpload } from '../../shared/file-upload';

/**
 * Uploads a CV and reports the result. Upload errors are shown under the drop zone. Uploading a file that already
 * exists emits `duplicate` with the existing CV id instead of an error.
 */
@Component({
  selector: 'app-cv-uploader',
  imports: [FileUpload],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-file-upload [busy]="uploading()" [error]="error()" (fileSelected)="upload($event)" />`,
})
export class CvUploader {
  private readonly cvs = inject(CvService);

  readonly uploaded = output<Cv>();
  readonly duplicate = output<string>();

  readonly uploading = signal(false);
  readonly error = signal<string | null>(null);

  upload(file: File): void {
    this.uploading.set(true);
    this.error.set(null);
    this.cvs.upload(file).subscribe({
      next: (cv) => {
        this.uploading.set(false);
        this.uploaded.emit(cv);
      },
      error: (error: ApiError) => {
        this.uploading.set(false);
        const existingId = error.details?.['cvId'];
        if (error.code === 'DUPLICATE_CV' && existingId) {
          this.duplicate.emit(existingId);
        } else {
          this.error.set(error.message);
        }
      },
    });
  }
}
