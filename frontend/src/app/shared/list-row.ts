import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * A rounded row with an icon, a title and a subtitle that links to a page (Figma: Row on the dashboards).
 * Project the right-hand side (status, coverage badge, actions) as content.
 */
@Component({
  selector: 'app-list-row',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="main" [routerLink]="link()">
      <span class="icon-circle" aria-hidden="true"><span class="icon">{{ icon() }}</span></span>
      <span class="text">
        <strong>{{ title() }}</strong>
        <small>{{ subtitle() }}</small>
      </span>
    </a>
    <div class="end"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 10px 20px 10px 10px;
      border-radius: var(--radius-pill);
      background: var(--white);
      transition: box-shadow 0.15s;
    }
    :host(:hover) { box-shadow: 0 0 0 1px var(--line); }
    .main { display: flex; flex: 1; align-items: center; gap: 16px; min-width: 0; color: inherit; text-decoration: none; }
    .main:hover { color: inherit; }
    .icon-circle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      flex-shrink: 0;
      border-radius: 24px;
      background: var(--accent-soft);
      color: var(--accent);
    }
    .text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    strong, small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    strong { font-size: 14px; font-weight: 600; }
    small { color: var(--muted); font-size: 12px; font-weight: 500; }
    .end { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
    .end:empty { display: none; }
    /* Phones: the trailing items (status, score, date) go under the title so the title keeps its width. */
    @media (max-width: 560px) {
      :host { flex-wrap: wrap; gap: 8px 12px; padding: 12px 16px 12px 12px; border-radius: var(--radius-card); }
      .main { flex-basis: 100%; }
      .end { flex-wrap: wrap; gap: 8px; padding-left: 64px; }
    }
  `,
})
export class ListRow {
  readonly icon = input('description');
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly link = input.required<string | unknown[]>();
}
