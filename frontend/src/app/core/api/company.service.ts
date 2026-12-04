import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { Company, CompanyRequest } from '../models';

/** The recruiter's company profile. See docs/api.md, "Company". */
@Injectable({ providedIn: 'root' })
export class CompanyService {
  private readonly http = inject(HttpClient);

  /** `404` until the company is created; callers handle it, so it skips the toast. */
  get(): Observable<Company> {
    return this.http.get<Company>('/api/recruiter/company', { context: new HttpContext().set(SKIP_ERROR_TOAST, true) });
  }

  /** Creates or updates. Validation errors are shown on the form. */
  save(company: CompanyRequest): Observable<Company> {
    return this.http.put<Company>('/api/recruiter/company', company, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }
}
