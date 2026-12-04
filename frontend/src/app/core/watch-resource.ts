import { Observable, filter, interval, merge, of, switchMap, takeWhile } from 'rxjs';
import { AsyncResource, ResourceType, TaskStatus } from './models';
import { RealtimeService } from './realtime.service';

const FALLBACK_REFRESH_MS = 10000;

/**
 * Loads a background resource and keeps it current until it is COMPLETED or FAILED.
 *
 * It reloads when the server sends an event for the resource, when the socket reconnects, and every 10 seconds while
 * the socket is down, so the page is correct with or without WebSocket. Unsubscribe when the page is destroyed
 * (for example with takeUntilDestroyed).
 */
export function watchResource<T>(
  realtime: RealtimeService,
  type: ResourceType,
  id: string,
  load: () => Observable<T>,
  statusOf: (resource: T) => TaskStatus = (resource) => (resource as AsyncResource).status,
): Observable<T> {
  const triggers = merge(
    of(null),
    realtime.on(type, id),
    realtime.connected$,
    interval(FALLBACK_REFRESH_MS).pipe(filter(() => !realtime.connected())),
  );
  return triggers.pipe(
    switchMap(() => load()),
    takeWhile((resource) => isInProgress({ status: statusOf(resource) }), true),
  );
}

export function isInProgress(resource: Pick<AsyncResource, 'status'>): boolean {
  return resource.status === 'PENDING' || resource.status === 'PROCESSING';
}
