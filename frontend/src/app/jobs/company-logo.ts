import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/** The company logo, or its initials on a soft accent tile when there is no logo or it fails to load. */
@Component({
  selector: 'app-company-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[style.--size.px]': 'size()' },
  template: `
    @if (logoUrl() && !failed()) {
      <img [src]="logoUrl()" alt="" [width]="size()" [height]="size()" (error)="failed.set(true)" />
    } @else {
      <span>{{ initials() }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--size);
      height: var(--size);
      flex-shrink: 0;
      overflow: hidden;
      border-radius: calc(var(--size) / 3.5);
      background: var(--accent-soft);
      color: var(--accent);
      font-size: calc(var(--size) / 2.6);
      font-weight: 700;
    }
    img { width: 100%; height: 100%; object-fit: cover; }
  `,
})
export class CompanyLogo {
  readonly name = input<string | null | undefined>('');
  readonly logoUrl = input<string | null | undefined>(null);
  readonly size = input(44);
  readonly failed = signal(false);

  readonly initials = computed(() =>
    (this.name() ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]!.toUpperCase())
      .join('') || '?',
  );
}
