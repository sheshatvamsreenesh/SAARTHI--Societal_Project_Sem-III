import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { compareCandidates } from './evidence';
import type { CandidateDetail, CandidateRow, CompanyOpportunityRow } from './types';

/** The company's own opportunities (RLS: approved recruiters of that company only). */
export async function loadCompanyOpportunities(supabase: SupabaseClient): Promise<{ rows: CompanyOpportunityRow[]; error: string | null }> {
  const { data, error } = await supabase.from('company_opportunities').select('*').order('updated_at', { ascending: false });
  if (error) return { rows: [], error: 'Opportunities could not be loaded. Please refresh the page.' };
  return { rows: (data ?? []) as CompanyOpportunityRow[], error: null };
}

/** Applicants to the company's opportunities, in the transparent default order. */
export async function loadCandidates(supabase: SupabaseClient): Promise<{ rows: CandidateRow[]; error: string | null }> {
  const { data, error } = await supabase.rpc('hr_list_candidates');
  if (error) return { rows: [], error: 'Candidates could not be loaded. Please refresh the page.' };
  const rows = (Array.isArray(data) ? data : []) as CandidateRow[];
  return { rows: rows.sort(compareCandidates), error: null };
}

export async function loadCandidateDetail(supabase: SupabaseClient, applicationId: string): Promise<CandidateDetail | null> {
  const { data, error } = await supabase.rpc('hr_candidate_detail', { p_application_id: applicationId });
  if (error || !data) return null;
  return data as CandidateDetail;
}
