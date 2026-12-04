import { DestroyRef, Signal, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { RecruiterJobService } from '../../core/api/recruiter-job.service';
import { ApiError, Job } from '../../core/models';
import { RealtimeService } from '../../core/realtime.service';
import { watchResource } from '../../core/watch-resource';

/** One recruiter job, followed while its requirements are being extracted. */
export interface LiveJob {
  readonly value: Signal<Job | null>;
  readonly loadError: Signal<ApiError | null>;
  /** Loads the job and follows it until requirement extraction is COMPLETED or FAILED. */
  watch(id: string): void;
  /** Shows a job returned by an action (publish, close, retry) and follows it again. */
  set(job: Job): void;
}

/** Creates a LiveJob. Call from an injection context. */
export function liveJob(): LiveJob {
  const api = inject(RecruiterJobService);
  const realtime = inject(RealtimeService);
  const value = signal<Job | null>(null);
  const loadError = signal<ApiError | null>(null);
  let subscription: Subscription | undefined;

  const watch = (id: string): void => {
    subscription?.unsubscribe();
    loadError.set(null);
    subscription = watchResource(realtime, 'JOB_REQUIREMENTS', id, () => api.get(id), (job) => job.requirementsStatus)
      .subscribe({
        next: (job) => value.set(job),
        error: (error: ApiError) => loadError.set(error),
      });
  };

  inject(DestroyRef).onDestroy(() => subscription?.unsubscribe());

  return {
    value: value.asReadonly(),
    loadError: loadError.asReadonly(),
    watch,
    set(job) {
      value.set(job);
      watch(job.id);
    },
  };
}
