import { DOCUMENT } from '@angular/common';
import { DestroyRef, Signal, effect, inject, signal, untracked } from '@angular/core';

export interface SidebarDrawer {
  /** True while the sidebar is open on a small screen. */
  readonly open: Signal<boolean>;
  toggle(): void;
  close(): void;
}

/**
 * Open state of the dashboard sidebar on small screens, where it slides in over the page. It closes when the URL
 * changes (after following a link) and on Escape. Call from an injection context.
 */
export function sidebarDrawer(url: Signal<string>): SidebarDrawer {
  const open = signal(false);
  effect(() => {
    url();
    untracked(() => open.set(false));
  });
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open()) {
      open.set(false);
    }
  };
  const document = inject(DOCUMENT);
  document.addEventListener('keydown', onKey);
  inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', onKey));
  return { open: open.asReadonly(), toggle: () => open.update((v) => !v), close: () => open.set(false) };
}
