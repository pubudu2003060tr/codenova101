import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';

/**
 * A modal confirmation built on the native <dialog> element (focus trap, Esc to cancel).
 * Open it by setting `open` to true; it emits `confirmed` or `cancelled`.
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog (cancel)="$event.preventDefault(); cancelled.emit()" aria-labelledby="confirm-title">
      <h2 id="confirm-title">{{ title() }}</h2>
      <p>{{ message() }}</p>
      <div class="actions">
        <button type="button" (click)="cancelled.emit()" [disabled]="busy()">Cancel</button>
        <button type="button" class="btn-primary" [class.btn-danger]="danger()" (click)="confirmed.emit()" [disabled]="busy()">
          {{ busy() ? 'Please wait...' : confirmLabel() }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(440px, calc(100vw - 32px));
      padding: 28px;
      border: 0;
      border-radius: var(--radius-lg);
      background: var(--white);
      color: var(--ink);
      box-shadow: var(--shadow-lg);
    }
    dialog::backdrop { background: rgb(14 15 26 / 0.4); }
    h2 { margin: 0 0 8px; font-size: 20px; }
    p { margin: 0 0 20px; color: var(--muted); }
    .actions { display: flex; justify-content: flex-end; gap: 8px; }
    .btn-danger,
    .btn-danger:hover:not(:disabled) {
      background: var(--danger-fg);
      border-color: var(--danger-fg);
      color: var(--white);
    }
  `,
})
export class ConfirmDialog {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');
  readonly danger = input(false);
  readonly busy = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.open() && !element.open) {
        element.showModal();
      } else if (!this.open() && element.open) {
        element.close();
      }
    });
  }
}
