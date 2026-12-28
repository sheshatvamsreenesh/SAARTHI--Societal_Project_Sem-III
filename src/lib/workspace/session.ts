import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '../supabase/server';
import { readAccountRole } from '../auth/role';
import { AUTH_CHECK_TIMEOUT_MS, withTimeout } from '../auth/timeout';

export type AccountSession = { supabase: SupabaseClient; userId: string; email: string; accountType?: unknown };

/** Verified Supabase user for Server Actions / Route Handlers, or null. */
export async function getAccountSession(): Promise<AccountSession | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  try {
    const result = await withTimeout(supabase.auth.getClaims(), AUTH_CHECK_TIMEOUT_MS, null);
    const claims = result?.data?.claims;
    if (!claims?.sub || result?.error) return null;
    return { supabase, userId: claims.sub, email: typeof claims.email === 'string' ? claims.email : '',
      accountType: (claims.user_metadata as Record<string, unknown> | undefined)?.account_type };
  } catch {
    return null;
  }
}

/** As getAccountSession, but null for recruiter accounts: used by every student action and API route. */
export async function getStudentSession(): Promise<AccountSession | null> {
  const session = await getAccountSession();
  if (!session) return null;
  return (await readAccountRole(session.supabase, session.accountType)) === 'hr' ? null : session;
}
