import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { CandidateSearchResponse, CandidateUploadResult, Evaluation } from '../models';

/** Candidate evaluations for a job. See docs/api.md, "Candidates and evaluations". */
@Injectable({ providedIn: 'root' })
export class EvaluationService {
  private readonly http = inject(HttpClient);

  /** Completed ones by coverage (highest first), then the rest, newest first. */
  list(jobId: string): Observable<Evaluation[]> {
    return this.http.get<Evaluation[]>(`/api/recruiter/jobs/${jobId}/evaluations`);
  }

  get(id: string): Observable<Evaluation> {
    return this.http.get<Evaluation>(`/api/recruiter/evaluations/${id}`);
  }

  /** 1-10 files. Each file is accepted or rejected on its own; errors are shown next to the upload area. */
  upload(jobId: string, files: File[]): Observable<CandidateUploadResult> {
    const body = new FormData();
    files.forEach((file) => body.append('files', file));
    return this.http.post<CandidateUploadResult>(`/api/recruiter/jobs/${jobId}/candidates`, body, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  /** Runs a failed evaluation again, or an outdated one against the new requirements. */
  retry(id: string): Observable<Evaluation> {
    return this.http.post<Evaluation>(`/api/recruiter/evaluations/${id}/retry`, {});
  }

  /** Direct uploads only. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/recruiter/evaluations/${id}`);
  }

  /** The original CV. It needs the bearer token, so it is fetched as a blob. */
  file(id: string): Observable<Blob> {
    return this.http.get(`/api/recruiter/evaluations/${id}/cv`, { responseType: 'blob' });
  }

  /** Natural-language search over the job's completed evaluations. Errors are shown next to the search box. */
  search(jobId: string, query: string): Observable<CandidateSearchResponse> {
    return this.http.post<CandidateSearchResponse>(`/api/recruiter/jobs/${jobId}/search`, { query }, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }
}
