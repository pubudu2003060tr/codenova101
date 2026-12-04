import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors';
import { CreateRoadmapRequest, Page, Roadmap } from '../models';

/** Roadmap endpoints. See docs/api.md, "Roadmaps". */
@Injectable({ providedIn: 'root' })
export class RoadmapService {
  private readonly http = inject(HttpClient);

  /** One page, newest first. */
  list(size = 20, page = 0): Observable<Page<Roadmap>> {
    return this.http.get<Page<Roadmap>>('/api/roadmaps', { params: { page, size } });
  }

  /** The roadmaps of one analysis, newest first. */
  listForAnalysis(analysisId: string, size = 50): Observable<Page<Roadmap>> {
    return this.http.get<Page<Roadmap>>('/api/roadmaps', { params: { analysisId, page: 0, size } });
  }

  get(id: string): Observable<Roadmap> {
    return this.http.get<Roadmap>(`/api/roadmaps/${id}`);
  }

  /** The analysis must be completed. Errors are shown in the form. */
  create(analysisId: string, request: CreateRoadmapRequest): Observable<Roadmap> {
    return this.http.post<Roadmap>(`/api/analyses/${analysisId}/roadmaps`, request, {
      context: new HttpContext().set(SKIP_ERROR_TOAST, true),
    });
  }

  retry(id: string): Observable<Roadmap> {
    return this.http.post<Roadmap>(`/api/roadmaps/${id}/retry`, {});
  }
}
