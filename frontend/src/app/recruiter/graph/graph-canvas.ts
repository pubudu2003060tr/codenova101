import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { Core, ElementDefinition, EventObject, StylesheetJson } from 'cytoscape';
import { Graph } from '../../core/models';

/**
 * Draws the knowledge graph with Cytoscape (Figma: graph canvas on "Recruiter / Knowledge graph"). The graph data is
 * built by the backend; this only lays it out. `focusId` fades everything that is not connected to that node.
 * Cytoscape is loaded on first use so it is not in the main bundle.
 */
@Component({
  selector: 'app-graph-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #container class="canvas" role="img" [attr.aria-label]="ariaLabel()"></div>
    <div class="controls">
      <button type="button" class="btn-ghost" (click)="fit()" aria-label="Fit the graph to the view" title="Fit to view">
        <span class="icon" aria-hidden="true">fit_screen</span>
      </button>
    </div>
  `,
  styles: `
    :host { position: relative; display: block; min-height: 560px; border-radius: var(--radius-card); background: var(--white); overflow: hidden; }
    .canvas { position: absolute; inset: 0; }
    .controls { position: absolute; right: 12px; bottom: 12px; }
    .controls button { min-height: 36px; padding: 0 10px; background: var(--white); border-color: var(--line); }
  `,
})
export class GraphCanvas {
  readonly graph = input.required<Graph>();
  /** The node whose neighbourhood is highlighted; null shows everything. */
  readonly focusId = input<string | null>(null);
  readonly selectedId = input<string | null>(null);
  readonly ariaLabel = input('Skill knowledge graph');
  readonly nodeSelected = output<string | null>();

  private readonly container = viewChild.required<ElementRef<HTMLElement>>('container');
  private cy: Core | null = null;
  private drawn: Graph | null = null;
  private loading: ReturnType<typeof loadCytoscape> | null = null;

  constructor() {
    afterRenderEffect(() => {
      const graph = this.graph();
      const focusId = this.focusId();
      const selectedId = this.selectedId();
      void this.render(graph).then(() => this.highlight(focusId, selectedId));
    });
    inject(DestroyRef).onDestroy(() => this.cy?.destroy());
  }

  fit(): void {
    this.cy?.animate({ fit: { eles: this.cy.elements(':visible'), padding: 40 } }, { duration: 250 });
  }

  private async render(graph: Graph): Promise<void> {
    if (this.drawn === graph) {
      return;
    }
    this.loading ??= loadCytoscape();
    const cytoscape = await this.loading;
    if (this.drawn === graph) {
      return; // Another render finished first.
    }
    this.drawn = graph;
    this.cy?.destroy();
    const cy = cytoscape({
      container: this.container().nativeElement,
      elements: toElements(graph),
      style: graphStyle(),
      layout: { name: 'cose', animate: false, padding: 40, nodeRepulsion: () => 9000, idealEdgeLength: () => 90, randomize: false },
      minZoom: 0.3,
      maxZoom: 2.5,
      wheelSensitivity: 0.3,
      boxSelectionEnabled: false,
    });
    cy.on('tap', 'node', (event: EventObject) => this.nodeSelected.emit(event.target.id()));
    cy.on('tap', (event: EventObject) => {
      if (event.target === cy) {
        this.nodeSelected.emit(null);
      }
    });
    this.cy = cy;
  }

  private highlight(focusId: string | null, selectedId: string | null): void {
    const cy = this.cy;
    if (!cy) {
      return;
    }
    cy.batch(() => {
      cy.elements().removeClass('faded selected');
      if (focusId) {
        const focus = cy.getElementById(focusId);
        if (focus.nonempty()) {
          const keep = focus.closedNeighborhood();
          cy.elements().not(keep).addClass('faded');
        }
      }
      if (selectedId) {
        cy.getElementById(selectedId).addClass('selected');
      }
    });
  }
}

/** Loads Cytoscape on first use, in its own chunk. */
function loadCytoscape() {
  return import('cytoscape').then((m) => m.default);
}

function toElements(graph: Graph): ElementDefinition[] {
  return [
    ...graph.nodes.map((node) => ({
      group: 'nodes' as const,
      data: {
        id: node.id,
        label: node.type === 'CANDIDATE' && node.score != null ? `${node.label} · ${node.score}%` : node.label,
        type: node.type,
        coverage: node.coverage ?? '',
      },
    })),
    ...graph.edges.map((edge) => ({
      group: 'edges' as const,
      data: { id: edge.id, source: edge.source, target: edge.target, type: edge.type, strength: edge.strength ?? '' },
    })),
  ];
}

/** Colours come from the design tokens, read once from the page. */
function graphStyle(): StylesheetJson {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const accent = token('--accent', '#4a66e8');
  const accentSoft = token('--accent-soft', '#eaeefd');
  const accentMid = token('--accent-mid', '#a9b7f5');
  const ink = token('--ink', '#0e0f1a');
  const muted = token('--muted', '#6e6e78');
  const line = token('--line', '#e7e7ec');
  const canvas = token('--canvas', '#f7f7f8');
  const white = token('--white', '#ffffff');

  return [
    {
      selector: 'node',
      style: {
        shape: 'round-rectangle',
        'corner-radius': 18,
        label: 'data(label)',
        width: 'label',
        height: 'label',
        padding: '10px',
        'font-family': 'Plus Jakarta Sans, sans-serif',
        'font-size': 13,
        'font-weight': 600,
        'text-valign': 'center',
        'text-halign': 'center',
        'background-color': accentSoft,
        color: accent,
        'border-width': 0,
        'transition-property': 'opacity',
        'transition-duration': 150,
      },
    },
    { selector: 'node[type = "JOB"]', style: { 'background-color': ink, color: white, 'font-size': 16, padding: '14px' } },
    { selector: 'node[type = "CANDIDATE"]', style: { 'background-color': accent, color: white } },
    { selector: 'node[coverage = "MISSING"]', style: { 'background-color': white, color: ink, 'border-width': 1, 'border-style': 'dashed', 'border-color': ink } },
    { selector: 'node[coverage = "EXTRA"]', style: { 'background-color': canvas, color: muted } },
    { selector: 'node[type = "DOMAIN"]', style: { 'background-color': white, color: muted, 'border-width': 1, 'border-color': line } },
    { selector: 'node[type = "QUALIFICATION"]', style: { shape: 'tag', 'corner-radius': 8 } },
    {
      selector: 'edge',
      style: { width: 1, 'curve-style': 'bezier', 'line-color': accentMid, opacity: 0.9, 'transition-property': 'opacity', 'transition-duration': 150 },
    },
    { selector: 'edge[type = "REQUIRES_SKILL"], edge[type = "REQUIRES_QUALIFICATION"]', style: { 'line-color': line, width: 1.5 } },
    { selector: 'edge[type = "PREFERS_SKILL"]', style: { 'line-color': line, width: 1.5, 'line-style': 'dashed' } },
    { selector: 'edge[strength = "PARTIALLY_MATCHED"]', style: { 'line-style': 'dashed' } },
    { selector: 'edge[type = "BELONGS_TO_DOMAIN"]', style: { 'line-color': line, 'line-style': 'dotted' } },
    {
      selector: 'edge[type = "RELATED_TO"]',
      style: { 'line-color': muted, width: 1.5, 'line-style': 'dashed', 'line-dash-pattern': [6, 4], opacity: 0.6 },
    },
    { selector: '.faded', style: { opacity: 0.12 } },
    { selector: 'node.selected', style: { 'border-width': 3, 'border-style': 'solid', 'border-color': accent } },
    { selector: 'node[type = "CANDIDATE"].selected, node[type = "JOB"].selected', style: { 'border-color': accentMid } },
  ] as StylesheetJson;
}
