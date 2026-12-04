import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, signal, viewChild } from '@angular/core';
import type { COBEOptions } from 'cobe';

/** Base settings (from the Magic UI "Globe"), in the codenova accent colour. */
const DEFAULT_CONFIG: Omit<COBEOptions, 'width' | 'height' | 'onRender'> = {
  devicePixelRatio: 2,
  phi: 0,
  theta: 0.3,
  dark: 0,
  diffuse: 0.4,
  mapSamples: 16000,
  mapBrightness: 1.2,
  // cobe has no default for this one; left unset it reaches the shader as NaN and the sphere can render black.
  mapBaseBrightness: 0,
  baseColor: [1, 1, 1],
  markerColor: [74 / 255, 102 / 255, 232 / 255],
  glowColor: [0.92, 0.93, 0.99],
  markers: [
    { location: [6.9271, 79.8612], size: 0.1 }, // Colombo
    { location: [7.2906, 80.6337], size: 0.05 }, // Kandy
    { location: [19.076, 72.8777], size: 0.08 }, // Mumbai
    { location: [1.3521, 103.8198], size: 0.07 }, // Singapore
    { location: [25.2048, 55.2708], size: 0.06 }, // Dubai
    { location: [51.5072, -0.1276], size: 0.07 }, // London
    { location: [52.52, 13.405], size: 0.05 }, // Berlin
    { location: [40.7128, -74.006], size: 0.08 }, // New York
    { location: [37.7749, -122.4194], size: 0.06 }, // San Francisco
    { location: [-33.8688, 151.2093], size: 0.06 }, // Sydney
    { location: [35.6762, 139.6503], size: 0.06 }, // Tokyo
  ],
};

/**
 * Interactive 3D globe (Angular port of the Magic UI "Globe", built on cobe). Turns slowly, can be dragged, and
 * stays still for users who prefer reduced motion. cobe is loaded on first render, so it is its own chunk.
 */
@Component({
  selector: 'app-globe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.hidden]': 'hidden()' },
  template: `
    <canvas
      #canvas
      aria-hidden="true"
      (pointerdown)="grab($event)"
      (pointerup)="release()"
      (pointerout)="release()"
      (pointermove)="drag($event.clientX)"
      (touchmove)="$event.touches[0] && drag($event.touches[0].clientX)"
    ></canvas>
  `,
  styles: `
    :host { position: relative; display: block; width: 100%; max-width: 600px; aspect-ratio: 1; margin: 0 auto; }
    canvas { width: 100%; height: 100%; opacity: 0; transition: opacity 0.5s ease; contain: layout paint size; cursor: grab; touch-action: pan-y; }
    :host(.hidden) { display: none; }
    canvas.ready { opacity: 1; }
    canvas:active { cursor: grabbing; }
  `,
})
export class Globe {
  /** True when the browser cannot draw the globe. */
  readonly hidden = signal(false);
  /** Extra cobe options, merged over the defaults. */
  readonly config = input<Partial<COBEOptions>>({});

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private phi = 0;
  private width = 0;
  private dragStart: number | null = null;
  private dragOffset = 0;
  private dragDelta = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(async () => {
      const { default: createGlobe } = await import('cobe');
      const canvas = this.canvas().nativeElement;
      if (!canvas.isConnected) {
        return; // The page was left while cobe loaded.
      }
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const resize = () => (this.width = canvas.offsetWidth);
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);

      const config = { ...DEFAULT_CONFIG, ...this.config() };
      let globe: ReturnType<typeof createGlobe>;
      try {
        globe = createGlobe(canvas, {
          ...config,
          width: this.width * 2,
          height: this.width * 2,
          onRender: (state) => {
            if (this.dragStart === null && !still) {
              this.phi += 0.005;
            }
            state['phi'] = this.phi + this.dragDelta;
            state['width'] = this.width * 2;
            state['height'] = this.width * 2;
          },
        });
      } catch {
        // No WebGL (old device or disabled): leave the space empty rather than break the page.
        observer.disconnect();
        this.hidden.set(true);
        return;
      }
      setTimeout(() => canvas.classList.add('ready'));
      destroyRef.onDestroy(() => {
        globe.destroy();
        observer.disconnect();
      });
    });
  }

  grab(event: PointerEvent): void {
    this.dragStart = event.clientX;
    this.dragOffset = this.dragDelta;
  }

  release(): void {
    this.dragStart = null;
  }

  drag(clientX: number): void {
    if (this.dragStart !== null) {
      this.dragDelta = this.dragOffset + (clientX - this.dragStart) / 200;
    }
  }
}
