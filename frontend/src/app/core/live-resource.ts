import { DestroyRef, Signal, inject, signal } from '@angular/core';
import { Observable, Subscription, finalize } from 'rxjs';
import { ApiError, AsyncResource, Page, ResourceType, TaskStatus } from './models';
import { RealtimeService } from './realtime.service';
import { isInProgress, watchResource } from './watch-resource';

/** One background resource kept current with watchResource. */
export interface LiveResource<T extends AsyncResource> {
  /** The latest version; null until the first load. */
  readonly value: Signal<T | null>;
  /** Set when loading failed (for example 404). */
  readonly loadError: Signal<ApiError | null>;
  /** True while a retry request is running. */
  readonly retrying: Signal<boolean>;
  /** Loads the resource with this id and follows it until it is COMPLETED or FAILED. */
  watch(id: string): void;
  /** Sends a retry request, then follows the resource again. */
  retry(request: Observable<T>): void;
}

/** Creates a LiveResource. Call from an injection context (a component field or constructor). */
export function liveResource<T extends AsyncResource>(
  type: ResourceType,
  load: (id: string) => Observable<T>,
): LiveResource<T> {
  const realtime = inject(RealtimeService);
  const value = signal<T | null>(null);
  const loadError = signal<ApiError | null>(null);
  const retrying = signal(false);
  let subscription: Subscription | undefined;

  const watch = (id: string): void => {
    subscription?.unsubscribe();
    loadError.set(null);
    subscription = watchResource(realtime, type, id, () => load(id)).subscribe({
      next: (resource) => value.set(resource),
      error: (error: ApiError) => loadError.set(error),
    });
  };

  inject(DestroyRef).onDestroy(() => subscription?.unsubscribe());

  return {
    value: value.asReadonly(),
    loadError: loadError.asReadonly(),
    retrying: retrying.asReadonly(),
    watch,
    retry(request) {
      if (retrying()) {
        return;
      }
      retrying.set(true);
      request.pipe(finalize(() => retrying.set(false))).subscribe({
        next: (resource) => {
          value.set(resource);
          watch(resource.id);
        },
        error: () => undefined, // The error interceptor shows the message.
      });
    },
  };
}

/** A list of background resources; items that are still running are followed until they finish. */
export interface LiveList<T extends { id: string }> {
  /** The items, newest first; null until the first load. */
  readonly items: Signal<T[] | null>;
  readonly loadError: Signal<ApiError | null>;
  /** Loads the list again. */
  reload(): void;
  /** Adds an item to the top, or replaces it, and follows it while it runs. */
  upsert(item: T): void;
  /** Removes an item from the list (after it was deleted). */
  remove(id: string): void;
}

export interface LiveListOptions<T> {
  /** Reads the background status of an item: by default its `status`; a job uses `requirementsStatus`. */
  statusOf?: (item: T) => TaskStatus;
  /** Do not load at once; the page calls `reload()` when its route inputs are known. */
  lazy?: boolean;
}

/** Creates a LiveList and loads it (unless `lazy`). Call from an injection context. */
export function liveList<T extends { id: string }>(
  type: ResourceType,
  /** A page or a plain array (some recruiter lists are not paginated). */
  loadPage: () => Observable<Page<T> | T[]>,
  loadOne: (id: string) => Observable<T>,
  options: LiveListOptions<T> = {},
): LiveList<T> {
  const statusOf = options.statusOf ?? ((item: T) => (item as unknown as AsyncResource).status);
  const realtime = inject(RealtimeService);
  const items = signal<T[] | null>(null);
  const loadError = signal<ApiError | null>(null);
  const watched = new Map<string, Subscription>();

  const replace = (item: T): void =>
    items.update((list) => (list ?? []).map((existing) => (existing.id === item.id ? item : existing)));

  const follow = (item: T): void => {
    watched.get(item.id)?.unsubscribe();
    watched.delete(item.id);
    if (isInProgress({ status: statusOf(item) })) {
      watched.set(
        item.id,
        watchResource(realtime, type, item.id, () => loadOne(item.id), statusOf).subscribe({
          next: replace,
          error: () => undefined,
        }),
      );
    }
  };

  const stopAll = (): void => {
    watched.forEach((s) => s.unsubscribe());
    watched.clear();
  };

  let loading: Subscription | undefined;

  const reload = (): void => {
    loadError.set(null);
    loading?.unsubscribe(); // A newer load wins over one still running.
    loading = loadPage().subscribe({
      next: (result) => {
        const list = Array.isArray(result) ? result : result.items;
        stopAll();
        items.set(list);
        list.forEach(follow);
      },
      error: (error: ApiError) => loadError.set(error),
    });
  };

  inject(DestroyRef).onDestroy(() => {
    loading?.unsubscribe();
    stopAll();
  });
  if (!options.lazy) {
    reload();
  }

  return {
    items: items.asReadonly(),
    loadError: loadError.asReadonly(),
    reload,
    upsert(item) {
      const exists = (items() ?? []).some((existing) => existing.id === item.id);
      if (exists) {
        replace(item);
      } else {
        items.update((list) => [item, ...(list ?? [])]);
      }
      follow(item);
    },
    remove(id) {
      watched.get(id)?.unsubscribe();
      watched.delete(id);
      items.update((list) => (list ?? []).filter((item) => item.id !== id));
    },
  };
}
