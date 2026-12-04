import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Colour key of the graph (Figma: Legend). Every colour is also named. */
@Component({
  selector: 'app-graph-legend',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3>Legend</h3>
    <ul>
      <li><span class="dot job"></span>Job</li>
      <li><span class="dot candidate"></span>Candidate</li>
      <li><span class="dot covered"></span>Covered skill</li>
      <li><span class="dot missing"></span>Missing skill</li>
      <li><span class="dot extra"></span>Extra skill</li>
      <li><span class="dot domain"></span>Domain</li>
    </ul>
    <p>Dashed line = preferred skill or partial match</p>
    <p><span class="related" aria-hidden="true"></span>Grey dashed line = related skills (suggested by AI)</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 8px; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    h3 { margin: 0; font-size: 15px; }
    ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 500; }
    li { display: flex; align-items: center; gap: 8px; }
    .dot { width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; }
    .job { background: var(--ink); }
    .candidate { background: var(--accent); }
    .covered { background: var(--accent-soft); }
    .missing { background: var(--white); border: 1.5px solid var(--ink); }
    .extra { background: var(--canvas); border: 1px solid var(--line); }
    .domain { background: var(--white); border: 1px solid var(--line); }
    p { margin: 0; color: var(--muted); font-size: 12px; }
    .related { display: inline-block; width: 18px; margin-right: 6px; vertical-align: middle; border-top: 1.5px dashed var(--muted); }
  `,
})
export class GraphLegend {}
