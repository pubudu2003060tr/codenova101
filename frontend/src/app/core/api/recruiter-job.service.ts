import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { Job, JobRequest } from '../models';

/** The recruiter's own jobs. See docs/api.md, "Jobs". */
@Injectable({ providedIn: 'root' })
export class RecruiterJobService {
  private readonly http = inject(HttpClient);

  /** Newest first, not paginated. `requirements` is empty in the list. */
  list(): Observable<Job[]> {
    return this.http.get<Job[]>('/api/recruiter/jobs');
  }

  get(id: string): Observable<Job> {
    return this.http.get<Job>(`/api/recruiter/jobs/${id}`);
  }

  /** Form errors (validation, no company) are shown on the form. */
  create(job: JobRequest): Observable<Job> {
    return this.http.post<Job>('/api/recruiter/jobs', job, { context: new HttpContext().set(SKIP_ERROR_TOAST, true) });
  }

  update(id: string, job: JobRequest): Observable<Job> {
    return this.http.put<Job>(`/api/recruiter/jobs/${id}`, job, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  publish(id: string): Observable<Job> {
    return this.http.post<Job>(`/api/recruiter/jobs/${id}/publish`, {});
  }

  close(id: string): Observable<Job> {
    return this.http.post<Job>(`/api/recruiter/jobs/${id}/close`, {});
  }

  retryRequirements(id: string): Observable<Job> {
    return this.http.post<Job>(`/api/recruiter/jobs/${id}/requirements/retry`, {});
  }
}
