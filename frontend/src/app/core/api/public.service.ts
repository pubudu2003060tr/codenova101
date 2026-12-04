import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Company, CompanyDetails, Job, JobSearch, Page } from '../models';

/** The public site: open jobs and companies, no login needed. See docs/api.md, "Public". */
@Injectable({ providedIn: 'root' })
export class PublicService {
  private readonly http = inject(HttpClient);

  /** Open jobs, newest first. */
  jobs(search: JobSearch = {}): Observable<Page<Job>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(search)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<Page<Job>>('/api/public/jobs', { params });
  }

  /** `404` for drafts, closed jobs and passed deadlines. */
  job(id: string): Observable<Job> {
    return this.http.get<Job>(`/api/public/jobs/${id}`);
  }

  /** Companies with open jobs first. */
  companies(): Observable<Company[]> {
    return this.http.get<Company[]>('/api/public/companies');
  }

  company(id: string): Observable<CompanyDetails> {
    return this.http.get<CompanyDetails>(`/api/public/companies/${id}`);
  }
}
