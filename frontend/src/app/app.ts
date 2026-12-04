import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { RealtimeService } from './core/realtime.service';
import { Toasts } from './shared/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toasts],
  template: `
    <app-toasts />
    <router-outlet />
  `,
})
export class App {
  // Created here so the live connection follows login and logout for the whole app.
  private readonly realtime = inject(RealtimeService);
}
