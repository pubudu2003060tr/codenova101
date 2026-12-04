import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Graph } from '../models';

/** The skill knowledge graph of a job. See docs/api.md, "Knowledge graph". */
@Injectable({ providedIn: 'root' })
export class GraphService {
  private readonly http = inject(HttpClient);

  /** All completed, up-to-date evaluations when `evaluationIds` is empty. */
  get(jobId: string, evaluationIds: string[] = []): Observable<Graph> {
    const params = evaluationIds.length ? { evaluationIds: evaluationIds.join(',') } : undefined;
    return this.http.get<Graph>(`/api/recruiter/jobs/${jobId}/graph`, { params });
  }
}
