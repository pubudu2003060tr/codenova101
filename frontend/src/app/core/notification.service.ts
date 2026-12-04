import { Injectable, signal } from '@angular/core';

export interface Notice {
  id: number;
  kind: 'error' | 'info';
  text: string;
}

/** App-wide messages shown by the toast list in the root component. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 1;
  readonly notices = signal<Notice[]>([]);

  error(text: string): void {
    this.add('error', text);
  }

  info(text: string): void {
    this.add('info', text);
  }

  dismiss(id: number): void {
    this.notices.update((list) => list.filter((n) => n.id !== id));
  }

  private add(kind: Notice['kind'], text: string): void {
    // The same message is not stacked twice.
    if (this.notices().some((n) => n.text === text)) {
      return;
    }
    const id = this.nextId++;
    this.notices.update((list) => [...list, { id, kind, text }]);
    setTimeout(() => this.dismiss(id), 6000);
  }
}
