import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { StatusEvent, TaskError, TaskStatus } from '../core/models';
import { RealtimeService } from '../core/realtime.service';
import { StatusView } from './status-view';

type FaultMode = 'NONE' | 'MALFORMED_JSON' | 'TIMEOUT' | 'UNAVAILABLE' | 'FLAKY';

/**
 * Development page for demonstrating AI failure handling: switches the simulated failure and sends a small task
 * through the queue and the model. Works only when the backend runs with the dev profile.
 */
@Component({
  selector: 'app-dev-tools',
  imports: [StatusView],
  template: `
    <h1>AI connection test</h1>
    <p>Sends a small task through the queue to the AI model and shows the result when the server reports it.</p>

    <h2>Simulated failure</h2>
    <p>Current mode: <strong>{{ mode() ?? 'unknown' }}</strong></p>
    <div class="button-row">
      @for (option of modes; track option) {
        <button type="button" (click)="setMode(option)" [disabled]="mode() === option">{{ option }}</button>
      }
    </div>

    <h2>Test</h2>
    <button type="button" (click)="ping()" [disabled]="status() === 'PENDING' || status() === 'PROCESSING'">Run AI test</button>
    @if (status(); as current) {
      <app-status-view [status]="current" [error]="error()" (retry)="ping()">
        <p>The AI model answered: "{{ message() }}"</p>
      </app-status-view>
    }
  `,
})
export class DevTools {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly modes: FaultMode[] = ['NONE', 'FLAKY', 'MALFORMED_JSON', 'TIMEOUT', 'UNAVAILABLE'];
  readonly mode = signal<FaultMode | null>(null);
  readonly status = signal<TaskStatus | null>(null);
  readonly error = signal<TaskError | null>(null);
  readonly message = signal('');

  constructor() {
    this.http.get<{ mode: FaultMode }>('/api/dev/llm-fault-mode').subscribe({
      next: (r) => this.mode.set(r.mode),
      error: () => undefined,
    });
    inject(RealtimeService)
      .on('PING')
      .pipe(takeUntilDestroyed())
      .subscribe((event) => this.onEvent(event));
  }

  setMode(mode: FaultMode): void {
    this.http.put<{ mode: FaultMode }>('/api/dev/llm-fault-mode', { mode }).subscribe({
      next: (r) => this.mode.set(r.mode),
      error: () => undefined,
    });
  }

  ping(): void {
    this.error.set(null);
    this.status.set('PENDING');
    this.http.post('/api/dev/ai-ping', {}).subscribe({ error: () => this.status.set(null) });
  }

  private onEvent(event: StatusEvent): void {
    this.error.set(event.error);
    if (event.status === 'COMPLETED') {
      this.http
        .get<{ message?: string }>('/api/dev/ai-ping')
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: (r) => this.message.set(r.message ?? ''), error: () => undefined });
    }
    this.status.set(event.status as TaskStatus);
  }
}
