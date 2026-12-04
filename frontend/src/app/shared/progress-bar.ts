import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * A thin bar (Figma: Bar / Week track). `value` is the filled share in percent. `offset` moves the filled part to the
 * right, which turns the bar into a timeline segment (for example weeks 5-7 of 12).
 */
@Component({
  selector: 'app-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'presentation' },
  template: `<span class="fill" [style.left.%]="left()" [style.width.%]="width()"></span>`,
  styles: `
    :host {
      position: relative;
      display: block;
      width: 100%;
      height: var(--bar-height, 8px);
      overflow: hidden;
      border-radius: 999px;
      background: var(--canvas);
    }
    .fill {
      position: absolute;
      top: 0;
      bottom: 0;
      border-radius: inherit;
      background: var(--accent);
      transition: width 0.3s ease, left 0.3s ease;
    }
  `,
})
export class ProgressBar {
  readonly value = input(0);
  readonly offset = input(0);

  readonly left = computed(() => clamp(this.offset()));
  readonly width = computed(() => Math.min(clamp(this.value()), 100 - this.left()));
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
}
