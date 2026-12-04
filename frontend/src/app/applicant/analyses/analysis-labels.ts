import { Analysis } from '../../core/models';

/** "Backend Engineer · Acme", or "Backend Engineer · custom description". */
export function analysisTitle(analysis: Pick<Analysis, 'job'>): string {
  const { title, companyName, custom } = analysis.job;
  const source = custom ? 'custom description' : companyName;
  return [title || 'Untitled job', source].filter(Boolean).join(' · ');
}
