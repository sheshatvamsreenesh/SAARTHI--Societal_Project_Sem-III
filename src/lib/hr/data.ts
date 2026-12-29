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

/**
 * Short-lived link to the resume the candidate checked against this role.
 * Authorisation is decided in the database (approved recruiter, own company,
 * existing application). Returns null until docs/proposed-migrations/ is applied.
 */
export async function createCandidateResumeUrl(supabase: SupabaseClient, applicationId: string): Promise<string | null> {
  const { data: path, error } = await supabase.rpc('hr_candidate_resume_path', { p_application_id: applicationId });
  if (error || typeof path !== 'string' || !path) return null;
  const signed = await supabase.storage.from('resumes').createSignedUrl(path, 60);
  return signed.data?.signedUrl ?? null;
}

export async function loadCandidateDetail(supabase: SupabaseClient, applicationId: string): Promise<CandidateDetail | null> {
  const { data, error } = await supabase.rpc('hr_candidate_detail', { p_application_id: applicationId });
  if (error || !data) return null;
  return data as CandidateDetail;
}
