import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { Job, Page } from '../models';

/** Open jobs, readable without logging in. See docs/api.md, "Public". */
@Injectable({ providedIn: 'root' })
export class PublicJobService {
  private readonly http = inject(HttpClient);

  /** Open jobs, newest first. `q` is plain text matched against title, description, company and skills. */
  search(q: string, page = 0, size = 10): Observable<Page<Job>> {
    const params: Record<string, string | number> = { page, size };
    if (q.trim()) {
      params['q'] = q.trim();
    }
    return this.http.get<Page<Job>>('/api/public/jobs', { params });
  }

  /** A `404` means the job is no longer open; callers show their own message. */
  get(id: string): Observable<Job> {
    return this.http.get<Job>(`/api/public/jobs/${id}`, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) });
  }
}
