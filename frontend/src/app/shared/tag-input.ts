import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * A list of short texts (for example skills) shown as removable chips. Type and press Enter or a comma to add;
 * Backspace in an empty box removes the last one. Works with reactive forms as a `string[]` control.
 */
@Component({
  selector: 'app-tag-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TagInput), multi: true }],
  template: `
    <div class="box" [class.disabled]="disabled()" (click)="box.focus()">
      @for (tag of tags(); track tag; let i = $index) {
        <span class="tag">
          {{ tag }}
          <button type="button" class="remove" (click)="remove(i); $event.stopPropagation()" [attr.aria-label]="'Remove ' + tag" [disabled]="disabled()">
            <span class="icon" aria-hidden="true">close</span>
          </button>
        </span>
      }
      <input
        #box
        type="text"
        [id]="inputId()"
        [hidden]="tags().length >= max()"
        [placeholder]="tags().length ? '' : placeholder()"
        [maxLength]="maxLength()"
        [disabled]="disabled()"
        (keydown)="onKey($event, box)"
        (blur)="add(box); touched()"
      />
    </div>
    <small class="hint">{{ tags().length }} of {{ max() }} · press Enter or comma to add</small>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 6px; }
    .box {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      min-height: 48px;
      padding: 8px 10px;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      background: var(--white);
      cursor: text;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .box:focus-within { border-color: var(--accent); box-shadow: var(--focus-ring); }
    .box.disabled { opacity: 0.6; }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 4px 4px 4px 10px;
      border-radius: var(--radius-pill);
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 13px;
      font-weight: 600;
    }
    .remove { min-height: 0; padding: 2px; border: 0; background: transparent; color: inherit; }
    .remove .icon { font-size: 16px; }
    input[type='text'] { flex: 1; min-width: 140px; min-height: 30px; padding: 4px; border: 0; box-shadow: none; }
    input[type='text']:focus { box-shadow: none; }
    .hint { color: var(--muted); font-size: 12px; }
  `,
})
export class TagInput implements ControlValueAccessor {
  readonly inputId = input<string | null>(null);
  readonly placeholder = input('');
  readonly max = input(30);
  readonly maxLength = input(80);

  readonly tags = signal<string[]>([]);
  readonly disabled = signal(false);

  private onChange: (value: string[]) => void = () => undefined;
  touched: () => void = () => undefined;

  writeValue(value: string[] | null): void {
    this.tags.set(value ?? []);
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  onKey(event: KeyboardEvent, box: HTMLInputElement): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.add(box);
    } else if (event.key === 'Backspace' && !box.value && this.tags().length) {
      this.remove(this.tags().length - 1);
    }
  }

  /** Adds the typed text; a pasted "a, b, c" adds three. Duplicates (any case) are ignored. */
  add(box: HTMLInputElement): void {
    const parts = box.value.split(',').map((s) => s.trim()).filter(Boolean);
    box.value = '';
    if (!parts.length) {
      return;
    }
    const next = [...this.tags()];
    for (const part of parts) {
      if (next.length < this.max() && !next.some((t) => t.toLowerCase() === part.toLowerCase())) {
        next.push(part.slice(0, this.maxLength()));
      }
    }
    this.update(next);
  }

  remove(index: number): void {
    this.update(this.tags().filter((_, i) => i !== index));
  }

  private update(next: string[]): void {
    this.tags.set(next);
    this.onChange(next);
  }
}
