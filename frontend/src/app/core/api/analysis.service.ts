import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { Analysis, CreateAnalysisRequest, Page } from '../models';

/** Gap analysis endpoints. See docs/api.md, "Gap analyses". */
@Injectable({ providedIn: 'root' })
export class AnalysisService {
  private readonly http = inject(HttpClient);

  /** One page, newest first. */
  list(size = 20, page = 0): Observable<Page<Analysis>> {
    return this.http.get<Page<Analysis>>('/api/analyses', { params: { page, size } });
  }

  get(id: string): Observable<Analysis> {
    return this.http.get<Analysis>(`/api/analyses/${id}`);
  }

  /** Returns the new analysis, or the existing one for the same CV and job. Errors are shown in the form. */
  create(request: CreateAnalysisRequest): Observable<Analysis> {
    return this.http.post<Analysis>('/api/analyses', request, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  retry(id: string): Observable<Analysis> {
    return this.http.post<Analysis>(`/api/analyses/${id}/retry`, {});
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`/api/analyses/${id}`);
  }
}
