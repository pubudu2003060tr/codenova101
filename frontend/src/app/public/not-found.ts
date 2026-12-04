import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Any unknown address. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <span class="code" aria-hidden="true">404</span>
      <h1>This page does not exist</h1>
      <p>The link may be old or mistyped. These might help:</p>
      <div class="actions">
        <a class="btn btn-primary" routerLink="/">Home</a>
        <a class="btn" routerLink="/jobs">Browse jobs</a>
        <a class="btn" routerLink="/companies">Companies</a>
      </div>
    </section>
  `,
  styles: `
    :host { display: flex; flex: 1; align-items: center; justify-content: center; }
    section { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 56px 32px; border-radius: var(--radius-xl); background: var(--white); text-align: center; max-width: 560px; width: 100%; }
    .code { font-size: 72px; font-weight: 700; line-height: 1; color: var(--accent); letter-spacing: -0.04em; }
    h1 { margin: 0; font-size: 28px; }
    p { margin: 0; color: var(--muted); }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 8px; }
  `,
})
export class NotFound {}
