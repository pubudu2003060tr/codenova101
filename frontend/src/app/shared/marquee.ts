import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, booleanAttribute, computed, contentChild, input, numberAttribute } from '@angular/core';

/**
 * Endless scrolling row (Angular port of the Magic UI "Marquee"). Put the items in an `<ng-template>`; it is
 * rendered `repeat` times so the loop has no gap. Stops moving for users who prefer reduced motion.
 *
 * <app-marquee pauseOnHover><ng-template>...items...</ng-template></app-marquee>
 */
@Component({
  selector: 'app-marquee',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.vertical]': 'vertical()',
    '[class.pause-on-hover]': 'pauseOnHover()',
    '[class.reverse]': 'reverse()',
    '[style.--duration]': 'duration()',
  },
  template: `
    @for (i of copies(); track i) {
      <div class="track" [attr.aria-hidden]="i > 0 ? 'true' : null">
        <ng-container [ngTemplateOutlet]="items() ?? null" />
      </div>
    }
  `,
  styles: `
    :host { --gap: 1rem; display: flex; gap: var(--gap); overflow: hidden; padding: 8px; }
    :host(.vertical) { flex-direction: column; }
    .track { display: flex; flex-shrink: 0; justify-content: space-around; gap: var(--gap); animation: marquee var(--duration, 40s) linear infinite; }
    :host(.vertical) .track { flex-direction: column; animation-name: marquee-vertical; }
    :host(.reverse) .track { animation-direction: reverse; }
    :host(.pause-on-hover:hover) .track, :host(.pause-on-hover:focus-within) .track { animation-play-state: paused; }
    @keyframes marquee { from { transform: translateX(0); } to { transform: translateX(calc(-100% - var(--gap))); } }
    @keyframes marquee-vertical { from { transform: translateY(0); } to { transform: translateY(calc(-100% - var(--gap))); } }
    @media (prefers-reduced-motion: reduce) { .track { animation: none; } }
  `,
})
export class Marquee {
  readonly reverse = input(false, { transform: booleanAttribute });
  readonly pauseOnHover = input(false, { transform: booleanAttribute });
  readonly vertical = input(false, { transform: booleanAttribute });
  /** How many times the items are repeated. */
  readonly repeat = input(4, { transform: numberAttribute });
  /** One full loop, for example "40s". */
  readonly duration = input('40s');

  readonly items = contentChild(TemplateRef);
  readonly copies = computed(() => Array.from({ length: Math.max(1, this.repeat()) }, (_, i) => i));
}
