import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { Comparison } from '../models';

/** Candidate comparisons. See docs/api.md, "Comparison". */
@Injectable({ providedIn: 'root' })
export class ComparisonService {
  private readonly http = inject(HttpClient);

  /** The job's comparisons, newest first. */
  list(jobId: string): Observable<Comparison[]> {
    return this.http.get<Comparison[]>(`/api/recruiter/jobs/${jobId}/comparisons`);
  }

  get(id: string): Observable<Comparison> {
    return this.http.get<Comparison>(`/api/recruiter/comparisons/${id}`);
  }

  /** 2-5 completed, up-to-date evaluations. The caller shows `NOT_READY` and validation errors itself. */
  create(jobId: string, evaluationIds: string[]): Observable<Comparison> {
    return this.http.post<Comparison>(
      `/api/recruiter/jobs/${jobId}/comparisons`,
      { evaluationIds },
      { context: new HttpContext().set(SKIP_ERROR_TOAST, true) },
    );
  }

  retry(id: string): Observable<Comparison> {
    return this.http.post<Comparison>(`/api/recruiter/comparisons/${id}/retry`, {});
  }
}
