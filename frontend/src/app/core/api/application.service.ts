import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { Application, ApplicationStatus, Page, RecruiterApplication } from '../models';

/** Job applications for both roles. See docs/api.md, "Applications". */
@Injectable({ providedIn: 'root' })
export class ApplicationService {
  private readonly http = inject(HttpClient);

  /** Applicant: apply with one of their CVs. The apply dialog shows errors (ALREADY_APPLIED, NOT_READY, ...). */
  apply(jobId: string, cvId: string): Observable<Application> {
    return this.http.post<Application>('/api/applications', { jobId, cvId }, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  /** Applicant: own applications, newest first. With `jobId`, only the application to that job (if any). */
  mine(jobId?: string, size = 50): Observable<Page<Application>> {
    const params: Record<string, string | number> = { page: 0, size };
    if (jobId) {
      params['jobId'] = jobId;
    }
    return this.http.get<Page<Application>>('/api/applications', { params });
  }

  /** Recruiter: applications to one job, newest first. */
  forJob(jobId: string): Observable<RecruiterApplication[]> {
    return this.http.get<RecruiterApplication[]>(`/api/recruiter/jobs/${jobId}/applications`);
  }

  /** Recruiter: move an application to another status. */
  setStatus(id: string, status: ApplicationStatus): Observable<RecruiterApplication> {
    return this.http.patch<RecruiterApplication>(`/api/recruiter/applications/${id}/status`, { status });
  }
}
