import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { Cv, Page } from '../models';

/** CV endpoints. See docs/api.md, "CVs". */
@Injectable({ providedIn: 'root' })
export class CvService {
  private readonly http = inject(HttpClient);

  /** One page, newest first. */
  list(size = 20, page = 0): Observable<Page<Cv>> {
    return this.http.get<Page<Cv>>('/api/cvs', { params: { page, size } });
  }

  get(id: string): Observable<Cv> {
    return this.http.get<Cv>(`/api/cvs/${id}`);
  }

  /** Upload errors are shown next to the upload area, so they skip the global toast. */
  upload(file: File): Observable<Cv> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<Cv>('/api/cvs', body, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) });
  }

  retry(id: string): Observable<Cv> {
    return this.http.post<Cv>(`/api/cvs/${id}/retry`, {});
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/cvs/${id}`);
  }

  /** The original file. It needs the bearer token, so it is fetched as a blob instead of linked. */
  file(id: string): Observable<Blob> {
    return this.http.get(`/api/cvs/${id}/file`, { responseType: 'blob' });
  }
}
