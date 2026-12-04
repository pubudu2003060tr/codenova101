import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../http-context';
import { Company, CompanyDetails, Job, JobSearch, Page } from '../models';

/** The public site: open jobs and companies, no login needed. See docs/api.md, "Public". */
@Injectable({ providedIn: 'root' })
export class PublicService {
  private readonly http = inject(HttpClient);

  /** Open jobs, newest first. Every page that lists jobs shows its own error state, so no toast. */
  jobs(search: JobSearch = {}): Observable<Page<Job>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(search)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<Page<Job>>('/api/public/jobs', { params, context: quiet() });
  }

  /** `404` for drafts, closed jobs and passed deadlines. The page shows its own message, so no toast. */
  job(id: string): Observable<Job> {
    return this.http.get<Job>(`/api/public/jobs/${id}`, { context: quiet() });
  }

  /** Companies with open jobs first. The page shows its own error state, so no toast. */
  companies(): Observable<Company[]> {
    return this.http.get<Company[]>('/api/public/companies', { context: quiet() });
  }

  company(id: string): Observable<CompanyDetails> {
    return this.http.get<CompanyDetails>(`/api/public/companies/${id}`, { context: quiet() });
  }
}

/** Pages that show an inline error state skip the error toast, so the same error is not shown twice. */
function quiet(): HttpContext {
  return new HttpContext().set(SKIP_ERROR_TOAST, true);
}
