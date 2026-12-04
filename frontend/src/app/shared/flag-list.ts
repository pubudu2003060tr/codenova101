import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SecurityFlag, TimelineFlag } from '../core/models';

/**
 * Security warnings (instruction-like text removed from the CV) and timeline points to verify.
 * Renders nothing when both lists are empty.
 */
@Component({
  selector: 'app-flag-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (securityFlags().length) {
      <div class="flag flag-security" role="note">
        <span class="icon" aria-hidden="true">shield</span>
        <div>
          <strong>Instruction-like text was removed from this CV</strong>
          <span>It was ignored during the analysis.</span>
          @for (flag of securityFlags(); track $index) {
            <q>{{ flag.excerpt }}</q>
          }
        </div>
      </div>
    }
    @for (flag of timelineFlags(); track $index) {
      <div class="flag" role="note">
        <span class="icon" aria-hidden="true">schedule</span>
        <div>
          <strong>Point to verify</strong>
          <span>{{ flag.message }}</span>
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 8px; }
    :host:empty { display: none; }
    .flag {
      display: flex;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 12px;
    }
    .flag-security { background: var(--warning-bg); color: var(--warning-fg); }
    .flag div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .flag strong { font-weight: 600; }
    .flag span { color: var(--gray-700); }
    .icon { font-size: 18px; }
    q { color: var(--gray-700); font-style: italic; overflow-wrap: anywhere; }
  `,
})
export class FlagList {
  readonly securityFlags = input<SecurityFlag[]>([]);
  readonly timelineFlags = input<TimelineFlag[]>([]);
}
