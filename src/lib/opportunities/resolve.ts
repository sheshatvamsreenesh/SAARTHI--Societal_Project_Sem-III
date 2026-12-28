import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Opportunity } from '../../types/saarthi';
import { loadPublishedCompanyOpportunities } from '../hr/public';
import { findSampleOpportunity, isCompanyOpportunityId, isJoobleId } from './catalog';
import { findJoobleOpportunity } from './jooble';

export function isValidOpportunityId(id: unknown): id is string {
  return typeof id === 'string' && (/^opp-[a-z0-9-]{1,60}$/.test(id) || isJoobleId(id) || isCompanyOpportunityId(id));
}

/**
 * Resolves an opportunity on the server from trusted sources only:
 * the built-in sample catalogue, the cached Jooble search it came from,
 * a published opportunity of an approved company (HR portal),
 * or a snapshot the student stored earlier (their own rows, via RLS).
 * Client-submitted opportunity data is never trusted.
 */
export async function resolveOpportunity(
  id: string,
  context: { q?: string | null; l?: string | null } = {},
  supabase?: SupabaseClient | null
): Promise<Opportunity | undefined> {
  if (!isValidOpportunityId(id)) return undefined;
  const sample = findSampleOpportunity(id);
  if (sample) return { ...sample, source: 'sample' };

  const isCompany = isCompanyOpportunityId(id);
  if (isCompany) {
    const [published] = await loadPublishedCompanyOpportunities(id, supabase);
    if (published) return published;
    // Closed / expired: only students who already saved or applied can reopen it (their own snapshot).
    if (!supabase) return undefined;
  }

  if (supabase) {
    for (const table of ['saved_opportunities', 'applications', 'eligibility_checks'] as const) {
      const { data } = await supabase.from(table).select('opportunity').eq('opportunity_id', id).limit(1).maybeSingle();
      if (data?.opportunity) return isCompany ? { ...(data.opportunity as Opportunity), closed: true } : (data.opportunity as Opportunity);
    }
  }

  if (!isJoobleId(id)) return undefined;
  return findJoobleOpportunity(id, context.q, context.l);
}
