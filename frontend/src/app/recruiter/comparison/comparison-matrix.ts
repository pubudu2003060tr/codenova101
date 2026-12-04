import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Comparison } from '../../core/models';
import { MatchChip } from '../../shared/chip';

/**
 * Requirements by candidate (Figma: Matrix on "Recruiter / Comparison"). Columns are the ranked candidates; each cell
 * shows the match status, with the CV evidence as a tooltip.
 */
@Component({
  selector: 'app-comparison-matrix',
  imports: [MatchChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = comparison();
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th scope="col" class="req">Requirement</th>
            @for (candidate of c.candidates; track candidate.evaluationId) {
              <th scope="col" [class.recommended]="candidate.evaluationId === c.recommendation?.evaluationId">
                {{ candidate.rank }}. {{ candidate.name }} · {{ candidate.coverage }}%
                <small>{{ candidate.requiredMatched }} of {{ candidate.requiredTotal }} required matched</small>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (row of c.matrix; track row.requirementId) {
            <tr>
              <th scope="row" class="req">{{ row.name }} <span class="importance">({{ row.importance === 'REQUIRED' ? 'required' : 'preferred' }})</span></th>
              @for (cell of row.cells; track cell.evaluationId) {
                <td [attr.title]="cell.evidence">
                  <app-match-chip [status]="cell.status" />
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    :host { display: block; padding: 20px; border-radius: var(--radius-card); background: var(--white); }
    .scroll { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 11px 12px 11px 0; border-bottom: 1px solid var(--line); text-align: left; vertical-align: middle; }
    thead th { font-size: 16px; font-weight: 600; min-width: 200px; }
    thead th small { display: block; margin-top: 2px; color: var(--muted); font-size: 12px; font-weight: 500; }
    thead th.recommended { color: var(--accent); }
    th.req { width: 340px; min-width: 220px; font-size: 14px; font-weight: 600; }
    @media (max-width: 760px) {
      th.req { position: sticky; left: 0; z-index: 1; min-width: 150px; background: var(--white); box-shadow: 1px 0 0 var(--line); }
      thead th { min-width: 150px; }
    }
    .importance { font-weight: 600; }
    td { cursor: default; }
  `,
})
export class ComparisonMatrix {
  readonly comparison = input.required<Comparison>();
}
