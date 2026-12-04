import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Coverage percentage in a hexagon (Figma: Badge). The explanation of the score is shown as a tooltip. */
@Component({
  selector: 'app-coverage-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.title]': 'explanation() || null',
    '[attr.aria-label]': '"Coverage " + coverage() + "%"',
    role: 'img',
  },
  template: `
    <img src="images/coverage-hexagon.svg" alt="" width="42" height="48" />
    <span>{{ coverage() }}%</span>
  `,
  styles: `
    :host {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      flex-shrink: 0;
    }
    img {
      position: absolute;
      inset: 0 6.7%;
    }
    span {
      position: relative;
      color: var(--accent);
      font-size: 11px;
      font-weight: 700;
    }
  `,
})
export class CoverageBadge {
  readonly coverage = input.required<number>();
  readonly explanation = input<string | null>(null);
}
