import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Marquee } from '../../shared/marquee';

/** Partner logos, in public/images/partners/ (each about 120 px high). */
const PARTNERS = [
  { name: 'Microsoft', src: 'images/partners/microsoft.png' },
  { name: 'JetBrains', src: 'images/partners/jetbrains.png' },
  { name: 'Treinetic', src: 'images/partners/treinetic.png' },
  { name: 'Coca-Cola', src: 'images/partners/coca-cola.png' },
  { name: 'Shell', src: 'images/partners/shell.png' },
  { name: 'aMP', src: 'images/partners/amp.png' },
  { name: 'Nike', src: 'images/partners/nike.png' },
];

/** "Our partners": grey partner logos sliding in an endless row (Magic UI Marquee); a logo shows its colours on hover. */
@Component({
  selector: 'app-partners',
  imports: [Marquee],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <span class="eyebrow">Our partners</span>
      <h2 id="partners-title">Trusted by teams that hire</h2>
    </div>

    <div class="band">
      <app-marquee pauseOnHover duration="35s">
        <ng-template>
          @for (partner of partners; track partner.name) {
            <span class="logo-tile" [title]="partner.name">
              <img [src]="partner.src" [alt]="partner.name" height="120" loading="lazy" />
            </span>
          }
        </ng-template>
      </app-marquee>
      <div class="fade left" aria-hidden="true"></div>
      <div class="fade right" aria-hidden="true"></div>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 24px; }
    .head { display: flex; flex-direction: column; align-items: center; gap: 6px; text-align: center; }
    .eyebrow { color: var(--accent); font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; }
    h2 { margin: 0; font-size: clamp(26px, 3vw, 32px); letter-spacing: -0.01em; }
    .band { position: relative; padding: 16px 0; border-radius: var(--radius-xl); background: var(--white); overflow: hidden; }
    app-marquee { --gap: 1.25rem; }
    .logo-tile { display: flex; align-items: center; justify-content: center; width: 184px; height: 96px; padding: 18px 24px; }
    .logo-tile img { width: auto; max-width: 100%; max-height: 100%; object-fit: contain; filter: grayscale(1); opacity: 0.6; transition: filter 0.25s ease, opacity 0.25s ease; }
    /* Grey until pointed at, then the logo's own colours. */
    .logo-tile:hover img { filter: none; opacity: 1; }
    .fade { position: absolute; top: 0; bottom: 0; width: 120px; pointer-events: none; }
    .fade.left { left: 0; background: linear-gradient(to right, var(--white), transparent); }
    .fade.right { right: 0; background: linear-gradient(to left, var(--white), transparent); }
    @media (max-width: 640px) { .fade { width: 48px; } .logo-tile { width: 140px; height: 76px; padding: 14px 18px; } }
  `,
})
export class Partners {
  readonly partners = PARTNERS;
}
