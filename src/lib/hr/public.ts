import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Opportunity } from '../../types/saarthi';
import { createSupabaseServerClient } from '../supabase/server';
import { companyOpportunityToOpportunity } from './opportunity';
import type { PublicCompanyOpportunity } from './types';

/**
 * Published opportunities of approved companies (public_company_opportunities()).
 * Returns [] when Supabase is not configured or the HR migration is not applied,
 * so the student listing keeps working exactly as before.
 */
export async function loadPublishedCompanyOpportunities(
  id: string | null = null,
  client?: SupabaseClient | null
): Promise<Opportunity[]> {
  const supabase = client ?? (await createSupabaseServerClient());
  if (!supabase) return [];
  try {
    const { data, error } = await supabase.rpc('public_company_opportunities', { p_id: id });
    if (error || !Array.isArray(data)) return [];
    return (data as PublicCompanyOpportunity[]).map(companyOpportunityToOpportunity);
  } catch {
    return [];
  }
}
