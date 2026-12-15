import 'server-only';
import type { AccountSession } from '../workspace/session';
import { FREE_ACCESS, planAccessFromProfile, type PlanAccess } from './access';

/**
 * Reads the student's plan and trial from the database for a Premium check.
 * Called on every Premium request, so trial expiry is checked at access time.
 */
export async function getPlanAccess(session: AccountSession): Promise<PlanAccess> {
  const { data, error } = await session.supabase.from('profiles').select('*').eq('id', session.userId).maybeSingle();
  if (error || !data) return FREE_ACCESS;
  return planAccessFromProfile(data as Record<string, unknown>);
}
