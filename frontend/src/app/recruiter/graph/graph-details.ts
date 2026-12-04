import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Graph, GraphCoverage, GraphNode } from '../../core/models';
import { IMPORTANCE_LABELS } from '../../shared/labels';

const COVERAGE_LABELS: Record<GraphCoverage, string> = {
  COVERED: 'Covered',
  MISSING: 'Missing',
  EXTRA: 'Extra',
};

const KIND_LABELS: Record<GraphNode['type'], string> = {
  JOB: 'Job',
  CANDIDATE: 'Selected candidate',
  SKILL: 'Selected skill',
  DOMAIN: 'Selected domain',
  QUALIFICATION: 'Selected qualification',
};

interface Line {
  text: string;
  evidence?: string;
}

/**
 * Details of the selected graph node (Figma: Node details). For a skill: who shows it and how well; for a candidate:
 * what they show; for a domain: its skills. Built from the graph's edges only.
 */
@Component({
  selector: 'app-graph-details',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (node(); as n) {
      <span class="eyebrow">{{ kind() }}</span>
      <h2>{{ n.label }}</h2>
      @if (meta()) {
        <p class="meta">{{ meta() }}</p>
      }
      <ul>
        @for (line of lines(); track $index) {
          <li [attr.title]="line.evidence ?? null">{{ line.text }}</li>
        } @empty {
          <li class="muted">Nothing connected.</li>
        }
      </ul>
      @if (related().length) {
        <h3>Related skills</h3>
        <ul class="related">
          @for (r of related(); track r.text) {
            <li><strong>{{ r.text }}</strong>@if (r.evidence) { <span class="muted"> · {{ r.evidence }}</span> }</li>
          }
        </ul>
      }
      @if (n.type === 'CANDIDATE') {
        <a class="btn" [routerLink]="['/recruiter/jobs', graph().jobId, 'candidates', n.id.slice(5)]">View evaluation</a>
      }
    } @else {
      <span class="eyebrow">Details</span>
      <p class="muted">Select a node to see how candidates relate to it. Hover a skill line to read its evidence.</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 8px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .eyebrow { color: var(--accent); font-size: 12px; font-weight: 600; }
    h2 { margin: 0; font-size: 22px; font-weight: 600; overflow-wrap: anywhere; }
    .meta { margin: 0; color: var(--muted); font-size: 13px; }
    p { margin: 0; font-size: 14px; }
    ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; font-size: 14px; max-height: 320px; overflow-y: auto; }
    .btn { width: fit-content; margin-top: 4px; }
    h3 { margin: 6px 0 0; font-size: 14px; }
    .related { gap: 6px; font-size: 13px; }
    .related strong { font-weight: 600; }
  `,
})
export class GraphDetails {
  readonly graph = input.required<Graph>();
  readonly nodeId = input<string | null>(null);

  private readonly byId = computed(() => new Map(this.graph().nodes.map((n) => [n.id, n])));
  readonly node = computed(() => (this.nodeId() ? this.byId().get(this.nodeId()!) ?? null : null));
  readonly kind = computed(() => (this.node() ? KIND_LABELS[this.node()!.type] : ''));

  /** For example "Required · Databases · Covered". */
  readonly meta = computed(() => {
    const n = this.node();
    if (!n) {
      return '';
    }
    if (n.type === 'CANDIDATE') {
      return n.score != null ? `${n.score}% coverage` : '';
    }
    const domain = this.graph()
      .edges.filter((e) => e.type === 'BELONGS_TO_DOMAIN' && e.source === n.id)
      .map((e) => this.byId().get(e.target)?.label)
      .filter(Boolean)
      .join(', ');
    return [n.importance ? IMPORTANCE_LABELS[n.importance] : null, domain || null, n.coverage ? COVERAGE_LABELS[n.coverage] : null]
      .filter(Boolean)
      .join(' · ');
  });

  /** Skills linked to the selected skill by a RELATED_TO edge, with the model's reason. */
  readonly related = computed<Line[]>(() => {
    const n = this.node();
    if (!n || n.type !== 'SKILL') {
      return [];
    }
    return this.graph()
      .edges.filter((e) => e.type === 'RELATED_TO' && (e.source === n.id || e.target === n.id))
      .map((e) => ({ text: this.byId().get(e.source === n.id ? e.target : e.source)?.label ?? '', evidence: e.reason }));
  });

  readonly lines = computed<Line[]>(() => {
    const n = this.node();
    if (!n) {
      return [];
    }
    const { edges, nodes } = this.graph();
    const label = (id: string) => this.byId().get(id)?.label ?? id;
    const strength = (s?: string) => (s === 'PARTIALLY_MATCHED' ? 'partial' : s === 'MATCHED' ? 'matched' : 'shows it');

    switch (n.type) {
      case 'SKILL':
      case 'QUALIFICATION': {
        const shown = edges.filter((e) => e.target === n.id && (e.type === 'HAS_DEMONSTRATED_SKILL' || e.type === 'HAS_QUALIFICATION'));
        const lines: Line[] = shown.map((e) => ({ text: `${label(e.source)}: ${strength(e.strength)}`, evidence: e.evidence }));
        if (n.requirementId) {
          // A job requirement: list the candidates that do not show it as well.
          const showing = new Set(shown.map((e) => e.source));
          nodes
            .filter((c) => c.type === 'CANDIDATE' && !showing.has(c.id))
            .forEach((c) => lines.push({ text: `${c.label}: not demonstrated` }));
        }
        return lines;
      }
      case 'CANDIDATE':
        return edges
          .filter((e) => e.source === n.id)
          .map((e) => ({ text: `${label(e.target)}: ${strength(e.strength)}`, evidence: e.evidence }));
      case 'DOMAIN':
        return edges.filter((e) => e.type === 'BELONGS_TO_DOMAIN' && e.target === n.id).map((e) => ({ text: label(e.source) }));
      case 'JOB':
        return edges
          .filter((e) => e.source === n.id && e.type !== 'RELATED_TO')
          .map((e) => ({ text: `${label(e.target)} (${e.type === 'PREFERS_SKILL' ? 'preferred' : 'required'})` }));
    }
  });
}
