import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '../supabase/server';
import { AUTH_CHECK_TIMEOUT_MS, withTimeout } from '../auth/timeout';

export type AccountSession = { supabase: SupabaseClient; userId: string; email: string };

/** Verified Supabase user for Server Actions / Route Handlers, or null. */
export async function getAccountSession(): Promise<AccountSession | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  try {
    const result = await withTimeout(supabase.auth.getClaims(), AUTH_CHECK_TIMEOUT_MS, null);
    const claims = result?.data?.claims;
    if (!claims?.sub || result?.error) return null;
    return { supabase, userId: claims.sub, email: typeof claims.email === 'string' ? claims.email : '' };
  } catch {
    return null;
  }
}
