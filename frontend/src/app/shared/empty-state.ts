import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Icon, message and one action (projected, for example a link button). */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="icon-circle" aria-hidden="true"><span class="icon">{{ icon() }}</span></span>
    <h3>{{ title() }}</h3>
    @if (message()) {
      <p>{{ message() }}</p>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 40px 20px;
      border-radius: var(--radius-card);
      background: var(--white);
      text-align: center;
    }
    .icon-circle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      margin-bottom: 4px;
      border-radius: 24px;
      background: var(--accent-soft);
      color: var(--accent);
    }
    h3 { margin: 0; font-size: 16px; }
    p { margin: 0 0 8px; color: var(--muted); max-width: 420px; }
  `,
})
export class EmptyState {
  readonly icon = input('inbox');
  readonly title = input.required<string>();
  readonly message = input<string | null>(null);
}
