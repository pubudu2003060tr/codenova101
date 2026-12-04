import { Injectable, effect, inject, signal } from '@angular/core';
import { RxStomp, RxStompState } from '@stomp/rx-stomp';
import { Observable, Subject, Subscription, filter } from 'rxjs';
import { AuthService } from './auth.service';
import { ResourceType, StatusEvent } from './models';

/**
 * Receives status events from the server over WebSocket. Events only say that something changed; pages reload the
 * data through the API. Connects while a user is logged in and reconnects automatically.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly auth = inject(AuthService);
  private client: RxStomp | null = null;
  private subscriptions: Subscription[] = [];
  private readonly eventSubject = new Subject<StatusEvent>();
  private readonly connectedSubject = new Subject<void>();

  /** True while the socket is open. */
  readonly connected = signal(false);
  /** Every status event for the current user. */
  readonly events$: Observable<StatusEvent> = this.eventSubject.asObservable();
  /** Emits each time the socket opens, including after a reconnect; pages reload pending data then. */
  readonly connected$: Observable<void> = this.connectedSubject.asObservable();

  constructor() {
    effect(() => {
      const token = this.auth.token();
      this.disconnect();
      if (token) {
        this.connect(token);
      }
    });
  }

  /** Events for one kind of resource, optionally one id. */
  on(type: ResourceType, id?: string): Observable<StatusEvent> {
    return this.events$.pipe(filter((e) => e.resourceType === type && (id === undefined || e.id === id)));
  }

  private connect(token: string): void {
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
    const client = new RxStomp();
    client.configure({
      brokerURL: `${protocol}://${location.host}/ws`,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 3000,
      heartbeatIncoming: 0,
      heartbeatOutgoing: 20000,
    });
    this.subscriptions = [
      client.connectionState$.subscribe((state) => {
        const open = state === RxStompState.OPEN;
        this.connected.set(open);
        if (open) {
          this.connectedSubject.next();
        }
      }),
      client.watch('/user/queue/updates').subscribe((message) => {
        try {
          this.eventSubject.next(JSON.parse(message.body) as StatusEvent);
        } catch {
          // An unreadable event is ignored; the periodic refresh still picks up the change.
        }
      }),
    ];
    client.activate();
    this.client = client;
  }

  private disconnect(): void {
    this.subscriptions.forEach((s) => s.unsubscribe());
    this.subscriptions = [];
    if (this.client) {
      void this.client.deactivate();
      this.client = null;
    }
    this.connected.set(false);
  }
}
