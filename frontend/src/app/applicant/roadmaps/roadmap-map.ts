import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { Roadmap, RoadmapMilestone, RoadmapSkill } from '../../core/models';
import { weekRange } from '../../shared/labels';
import { ProjectCard } from './project-card';
import { RoadmapOverview } from './roadmap-overview';
import { RoadmapSkillCard } from './roadmap-skill-card';
import { RoadmapDetail, RoadmapSelection } from './roadmap-detail';
import { skillsOf } from './roadmap-skills';

/** One milestone row: its skills split to the left and right of the path. */
interface Stage {
  index: number;
  milestone: RoadmapMilestone;
  weeks: string;
  left: StageSkill[];
  right: StageSkill[];
  total: number;
  done: number;
}

interface StageSkill {
  key: string;
  skill: RoadmapSkill;
}

/**
 * The roadmap drawn as a map: a path from start to finish with one node per milestone, the milestone's skills
 * branching to both sides, and the subtopics of each skill inside its card. Clicking a node opens its details.
 * Progress (skills marked as learned) is kept in this browser only.
 */
@Component({
  selector: 'app-roadmap-map',
  imports: [ProjectCard, RoadmapDetail, RoadmapOverview, RoadmapSkillCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-roadmap-overview [milestones]="stages().length" [skills]="totalSkills()" [topics]="totalSubtopics()"
                          [hours]="totalHours()" [done]="doneCount()" />

    <div class="map" role="list" aria-label="Milestones">
      <svg class="spine" viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true">
        <path d="M50 0 C 95 80, 5 170, 50 250 S 95 420, 50 500 S 5 670, 50 750 S 95 920, 50 1000" />
      </svg>

      <div class="row endpoint" role="listitem">
        <div class="side"></div>
        <div class="center">
          <div class="end-node">
            <span class="icon" aria-hidden="true">flag</span>
            <div><strong>Start</strong><span>{{ roadmap().jobTitle || 'Your target job' }}</span></div>
          </div>
          @if (roadmap().objectives.length) {
            <ul class="objectives">
              @for (objective of roadmap().objectives; track $index) {
                <li>{{ objective }}</li>
              }
            </ul>
          }
        </div>
        <div class="side"></div>
      </div>

      @for (stage of stages(); track stage.index) {
        <div class="row" role="listitem">
          <div class="side left">
            @for (item of stage.left; track item.key) {
              <app-roadmap-skill-card [skill]="item.skill" [done]="isDone(item.key)"
                                      (opened)="select({ kind: 'skill', index: stage.index, key: item.key })" />
            }
          </div>

          <div class="center" [class.has-left]="stage.left.length" [class.has-right]="stage.right.length">
            <button type="button" class="milestone" (click)="select({ kind: 'milestone', index: stage.index })"
                    [class.complete]="stage.total > 0 && stage.done === stage.total">
              <span class="step">{{ stage.index + 1 }}</span>
              <span class="when">
                {{ stage.weeks }}
                @if (stage.milestone.estimatedHours) {
                  · ~{{ stage.milestone.estimatedHours }} h
                }
              </span>
              <strong>{{ stage.milestone.title }}</strong>
              @if (stage.milestone.summary) {
                <span class="summary">{{ stage.milestone.summary }}</span>
              }
              @if (stage.total) {
                <span class="count">{{ stage.done }}/{{ stage.total }} learned</span>
              }
            </button>
            @if (stage.milestone.checkpoint) {
              <div class="checkpoint">
                <span class="icon" aria-hidden="true">task_alt</span>
                <p><strong>Checkpoint</strong>{{ stage.milestone.checkpoint }}</p>
              </div>
            }
          </div>

          <div class="side right">
            @for (item of stage.right; track item.key) {
              <app-roadmap-skill-card [skill]="item.skill" [done]="isDone(item.key)"
                                      (opened)="select({ kind: 'skill', index: stage.index, key: item.key })" />
            }
          </div>
        </div>
      }

      <div class="row endpoint" role="listitem">
        <div class="side"></div>
        <div class="center">
          <div class="end-node finish">
            <span class="icon" aria-hidden="true">emoji_events</span>
            <div><strong>Finish</strong><span>Build your portfolio</span></div>
          </div>
        </div>
        <div class="side"></div>
      </div>
    </div>

    @if (roadmap().projects.length) {
      <section class="projects" aria-label="Portfolio projects">
        @for (project of roadmap().projects; track $index) {
          <app-project-card [project]="project" [requirementNames]="requirementNames()" />
        }
      </section>
    }

    <app-roadmap-detail
      [roadmap]="roadmap()"
      [selection]="selection()"
      [requirementNames]="requirementNames()"
      [done]="done()"
      (closed)="selection.set(null)"
      (toggled)="toggle($event)"
    />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; }


    /* The map: three columns, a wavy path behind the centre one. */
    .map { position: relative; display: flex; flex-direction: column; gap: 36px; padding-top: 8px; }
    .spine { position: absolute; top: 0; bottom: 0; left: calc(50% - 60px); width: 120px; height: 100%; z-index: 0; }
    .spine path { fill: none; stroke: var(--accent); stroke-width: 3; vector-effect: non-scaling-stroke; }
    .row { position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1fr) 300px minmax(0, 1fr); align-items: center; }
    .side { display: flex; flex-direction: column; gap: 10px; position: relative; }
    .side.left { align-items: flex-end; padding-right: 28px; }
    .side.right { align-items: flex-start; padding-left: 28px; }

    /* Dotted connectors: each skill to a bracket at the column edge, the bracket to the milestone. */
    .side.left app-roadmap-skill-card::after, .side.right app-roadmap-skill-card::after {
      content: ''; position: absolute; top: 50%; width: 28px; border-top: 2px dotted var(--accent);
    }
    .side.left app-roadmap-skill-card::after { left: 100%; }
    .side.right app-roadmap-skill-card::after { right: 100%; }
    .side.left:not(:empty)::before, .side.right:not(:empty)::before {
      content: ''; position: absolute; top: 24px; bottom: 24px; border-left: 2px dotted var(--accent);
    }
    .side.left::before { right: 0; }
    .side.right::before { left: 0; }
    .center { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .has-left .milestone::before, .has-right .milestone::after {
      content: ''; position: absolute; top: 50%; width: 30px; border-top: 2px dotted var(--accent);
    }
    .has-left .milestone::before { right: 100%; }
    .has-right .milestone::after { left: 100%; }

    .milestone {
      position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; width: 240px; padding: 14px 16px;
      border: 2px solid var(--warning-border); border-radius: 14px; background: var(--warning-bg);
      color: var(--ink); text-align: center; white-space: normal; cursor: pointer; box-shadow: 0 2px 0 var(--warning-border);
    }
    .milestone:hover { transform: translateY(-1px); }
    .milestone.complete { border-color: var(--success-border); background: var(--success-bg); box-shadow: 0 2px 0 var(--success-border); }
    .step { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--ink); color: var(--white); font-size: 12px; font-weight: 700; }
    .when { color: var(--warning-fg); font-size: 12px; font-weight: 600; }
    .milestone.complete .when { color: var(--success-fg); }
    .milestone strong { font-size: 15px; line-height: 1.3; }
    .summary { color: var(--gray-700); font-size: 12px; line-height: 1.4; }
    .count { margin-top: 2px; color: var(--muted); font-size: 11px; font-weight: 600; }

    .checkpoint { display: flex; gap: 6px; width: 240px; padding: 8px 10px; border: 1px dashed var(--gray-300); border-radius: 10px; background: var(--white); font-size: 12px; }
    .checkpoint .icon { color: var(--success-fg); font-size: 16px; }
    .checkpoint p { margin: 0; }
    .checkpoint strong { display: block; color: var(--muted); font-size: 11px; }


    .end-node { display: flex; align-items: center; gap: 10px; padding: 10px 18px; border-radius: var(--radius-pill); background: var(--ink); color: var(--white); }
    .end-node.finish { background: var(--success-fg); }
    .end-node div { display: flex; flex-direction: column; }
    .end-node span:not(.icon) { font-size: 12px; opacity: .85; }
    .objectives { width: 280px; margin: 0; padding: 10px 14px 10px 28px; border-radius: 12px; background: var(--white); border: 1px solid var(--line); font-size: 12px; }

    .projects { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; }

    @media (max-width: 1000px) {
      .spine { left: 0; width: 40px; }
      .row { grid-template-columns: 1fr; gap: 10px; padding-left: 40px; }
      .center { align-items: flex-start; order: -1; }
      .side.left, .side.right { align-items: stretch; padding: 0; }
      .side::before, app-roadmap-skill-card::after, .milestone::before, .milestone::after { display: none; }
      app-roadmap-skill-card { width: 100%; }
    }
  `,
})
export class RoadmapMap {
  readonly roadmap = input.required<Roadmap>();
  /** Requirement names by id, from the analysis. */
  readonly requirementNames = input<Record<string, string>>({});

  readonly selection = signal<RoadmapSelection | null>(null);
  /** Keys ("milestone.skill") of skills marked as learned, saved per roadmap in this browser. */
  readonly done = signal<ReadonlySet<string>>(new Set());

  readonly stages = computed<Stage[]>(() =>
    this.roadmap().milestones.map((milestone, index) => {
      const skills = skillsOf(milestone).map((skill, j) => ({ key: `${index}.${j}`, skill }));
      const done = this.done();
      return {
        index,
        milestone,
        weeks: weekRange(milestone.startWeek, milestone.endWeek),
        left: skills.filter((_, j) => j % 2 === 0),
        right: skills.filter((_, j) => j % 2 === 1),
        total: skills.length,
        done: skills.filter((s) => done.has(s.key)).length,
      };
    }),
  );
  readonly totalSkills = computed(() => this.stages().reduce((sum, s) => sum + s.total, 0));
  readonly totalSubtopics = computed(() =>
    this.roadmap().milestones.reduce((sum, m) => sum + skillsOf(m).reduce((n, s) => n + s.subtopics.length, 0), 0),
  );
  readonly totalHours = computed(() => this.roadmap().milestones.reduce((sum, m) => sum + (m.estimatedHours ?? 0), 0));
  readonly doneCount = computed(() => this.stages().reduce((sum, s) => sum + s.done, 0));

  constructor() {
    // Load the saved progress whenever another roadmap is shown.
    effect(() => this.done.set(readProgress(this.roadmap().id)));
  }

  select(selection: RoadmapSelection): void {
    this.selection.set(selection);
  }

  isDone(key: string): boolean {
    return this.done().has(key);
  }

  toggle(key: string): void {
    const next = new Set(this.done());
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    this.done.set(next);
    saveProgress(this.roadmap().id, next);
  }
}

const PROGRESS_KEY = 'talenta.roadmap-progress.';

function readProgress(roadmapId: string): ReadonlySet<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY + roadmapId) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter((k): k is string => typeof k === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveProgress(roadmapId: string, done: ReadonlySet<string>): void {
  try {
    localStorage.setItem(PROGRESS_KEY + roadmapId, JSON.stringify([...done]));
  } catch {
    // Storage can be full or blocked; progress then lasts only for this visit.
  }
}
