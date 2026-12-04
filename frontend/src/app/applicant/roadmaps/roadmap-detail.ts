import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, input, output, viewChild } from '@angular/core';
import { Roadmap } from '../../core/models';
import { weekRange } from '../../shared/labels';
import { skillsOf } from './roadmap-skills';

/** What the details panel shows: a milestone, or one skill ("milestone.skill" key) of it. */
export type RoadmapSelection = { kind: 'milestone'; index: number } | { kind: 'skill'; index: number; key: string };

/**
 * Side panel with the full details of a milestone or a skill, built on the native <dialog> (focus trap, Esc closes).
 * A skill can be marked as learned here.
 */
@Component({
  selector: 'app-roadmap-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog (cancel)="$event.preventDefault(); closed.emit()" (click)="closeOnBackdrop($event)" aria-labelledby="detail-title">
      @if (milestone(); as m) {
        <header>
          <span class="eyebrow">
            Milestone {{ selection()!.index + 1 }} · {{ weeks() }}
            @if (m.estimatedHours) {
              · ~{{ m.estimatedHours }} h
            }
          </span>
          <button type="button" class="btn-ghost close" (click)="closed.emit()" aria-label="Close details">
            <span class="icon" aria-hidden="true">close</span>
          </button>
        </header>

        @if (skill(); as s) {
          <h2 id="detail-title">{{ s.name }}</h2>
          <span class="kind" [class.optional]="s.kind === 'OPTIONAL'">
            {{ s.kind === 'CORE' ? 'Core skill: closes a gap' : 'Optional extra' }}
          </span>
          @if (s.why) {
            <p class="lead">{{ s.why }}</p>
          }
          @if (s.subtopics.length) {
            <section>
              <h3>What to learn, in order</h3>
              <ol class="steps">
                @for (topic of s.subtopics; track $index) {
                  <li>{{ topic }}</li>
                }
              </ol>
            </section>
          }
          @if (s.practice) {
            <section class="practice">
              <h3><span class="icon" aria-hidden="true">construction</span>Practice</h3>
              <p>{{ s.practice }}</p>
            </section>
          }
          <p class="part-of">Part of: <strong>{{ m.title }}</strong></p>
          <button type="button" [class]="isDone() ? 'btn' : 'btn-primary'" (click)="toggled.emit(skillKey()!)">
            <span class="icon" aria-hidden="true">{{ isDone() ? 'undo' : 'check' }}</span>
            {{ isDone() ? 'Mark as not learned' : 'Mark as learned' }}
          </button>
        } @else {
          <h2 id="detail-title">{{ m.title }}</h2>
          @if (m.summary) {
            <p class="lead">{{ m.summary }}</p>
          }
          @if (gaps()) {
            <p class="gaps">Closes gaps in: <strong>{{ gaps() }}</strong></p>
          }
          @if (m.prerequisites.length) {
            <section><h3>Before you start</h3><ul>@for (item of m.prerequisites; track $index) { <li>{{ item }}</li> }</ul></section>
          }
          <section>
            <h3>Skills in this milestone</h3>
            <ul class="skill-list">
              @for (s of skills(); track $index) {
                <li>
                  <strong>{{ s.name }}</strong>
                  <span>{{ s.kind === 'CORE' ? 'Core' : 'Optional' }}{{ s.subtopics.length ? ' · ' + s.subtopics.length + ' topics' : '' }}</span>
                </li>
              }
            </ul>
          </section>
          @if (m.exercises.length) {
            <section><h3>Exercises</h3><ul>@for (item of m.exercises; track $index) { <li>{{ item }}</li> }</ul></section>
          }
          @if (m.outcomes.length) {
            <section><h3>You will be able to</h3><ul>@for (item of m.outcomes; track $index) { <li>{{ item }}</li> }</ul></section>
          }
          @if (m.checkpoint) {
            <section class="practice">
              <h3><span class="icon" aria-hidden="true">task_alt</span>Checkpoint</h3>
              <p>{{ m.checkpoint }}</p>
            </section>
          }
        }
      }
    </dialog>
  `,
  styles: `
    dialog {
      position: fixed; inset: 0 0 0 auto; width: min(440px, 100vw); height: 100vh; max-height: 100vh; margin: 0;
      padding: 24px; border: none; background: var(--white); color: var(--ink); box-shadow: var(--shadow-lg);
      display: none; flex-direction: column; gap: 14px; overflow-y: auto;
    }
    dialog[open] { display: flex; }
    dialog::backdrop { background: rgb(14 15 26 / 0.35); }
    header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .eyebrow { color: var(--warning-fg); font-size: 12px; font-weight: 700; }
    .close { min-height: 32px; padding: 0 6px; }
    h2 { margin: 0; font-size: 22px; }
    h3 { display: flex; align-items: center; gap: 6px; margin: 0 0 6px; color: var(--muted); font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; }
    h3 .icon { font-size: 16px; }
    p { margin: 0; }
    .lead { font-size: 15px; line-height: 1.5; }
    .kind { align-self: flex-start; padding: 3px 10px; border-radius: var(--radius-pill); background: var(--accent-soft); color: var(--accent); font-size: 12px; font-weight: 600; }
    .kind.optional { background: var(--canvas); color: var(--muted); }
    ul, ol { margin: 0; padding-left: 20px; font-size: 14px; display: flex; flex-direction: column; gap: 4px; }
    .steps li::marker { color: var(--accent); font-weight: 700; }
    .practice { padding: 12px 14px; border-radius: 12px; background: var(--warning-bg); }
    .practice h3 { color: var(--warning-fg); }
    .practice p { font-size: 14px; }
    .part-of, .gaps { color: var(--muted); font-size: 13px; }
    .skill-list { list-style: none; padding: 0; gap: 8px; }
    .skill-list li { display: flex; flex-direction: column; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; }
    .skill-list span { color: var(--muted); font-size: 12px; }
    button.btn, button.btn-primary { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; }
  `,
})
export class RoadmapDetail {
  readonly roadmap = input.required<Roadmap>();
  readonly selection = input<RoadmapSelection | null>(null);
  readonly requirementNames = input<Record<string, string>>({});
  readonly done = input<ReadonlySet<string>>(new Set());
  readonly closed = output<void>();
  /** Emits the key of the skill to mark as learned or not learned. */
  readonly toggled = output<string>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly milestone = computed(() => {
    const s = this.selection();
    return s ? (this.roadmap().milestones[s.index] ?? null) : null;
  });
  readonly skills = computed(() => {
    const m = this.milestone();
    return m ? skillsOf(m) : [];
  });
  readonly skillKey = computed(() => {
    const s = this.selection();
    return s?.kind === 'skill' ? s.key : null;
  });
  readonly skill = computed(() => {
    const key = this.skillKey();
    return key ? (this.skills()[Number(key.split('.')[1])] ?? null) : null;
  });
  readonly isDone = computed(() => {
    const key = this.skillKey();
    return !!key && this.done().has(key);
  });
  readonly weeks = computed(() => {
    const m = this.milestone();
    return m ? weekRange(m.startWeek, m.endWeek) : '';
  });
  readonly gaps = computed(() =>
    (this.milestone()?.requirementIds ?? [])
      .map((id) => this.requirementNames()[id])
      .filter(Boolean)
      .join(', '),
  );

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.selection() && !element.open) {
        element.showModal();
      } else if (!this.selection() && element.open) {
        element.close();
      }
    });
  }

  /** A click on the dimmed area outside the panel closes it. */
  closeOnBackdrop(event: MouseEvent): void {
    const element = this.dialog().nativeElement;
    if (event.target !== element) {
      return;
    }
    const box = element.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside) {
      this.closed.emit();
    }
  }
}
