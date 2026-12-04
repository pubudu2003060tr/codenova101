import { Observable } from 'rxjs';

/**
 * Opens a downloaded file in a new tab. Files need the bearer token, so they are fetched as a blob and opened from
 * memory. The tab is opened first, inside the click, so pop-up blockers allow it.
 */
export function openFileInNewTab(download: Observable<Blob>): void {
  const tab = window.open('', '_blank');
  download.subscribe({
    next: (blob) => {
      const url = URL.createObjectURL(blob);
      if (tab) {
        tab.location.href = url;
      } else {
        window.location.assign(url);
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    error: () => tab?.close(), // The error interceptor shows the message.
  });
}
