import type { Opportunity } from '../../types/saarthi';

/**
 * Opportunities offered for comparison on the Resume & Analysis page: the listing the
 * student came from (kept even after the URL no longer names it), the samples, and the
 * listings already in the student's own records. The kept listing comes first so a live
 * listing is never silently replaced by a sample one.
 */
export function buildOpportunityOptions(
  kept: readonly (Opportunity | null | undefined)[],
  samples: readonly Opportunity[],
  stored: readonly (Opportunity | null | undefined)[]
): Opportunity[] {
  const map = new Map<string, Opportunity>();
  for (const o of kept) if (o?.id && !map.has(o.id)) map.set(o.id, o);
  for (const o of samples) if (!map.has(o.id)) map.set(o.id, { ...o, source: 'sample' });
  for (const o of stored) if (o?.id && !map.has(o.id)) map.set(o.id, o);
  return Array.from(map.values());
}
