import 'server-only';
import { createSupabaseServerClient } from '../supabase/server';
import { AUTH_CHECK_TIMEOUT_MS, withTimeout } from './timeout';

import type { DashboardViewer } from './viewer-types';

export type { DashboardViewer };

/**
 * The verified Supabase user viewing the dashboard, or null (not signed in).
 * `fullName` is only the name entered at registration (auth metadata); the
 * saved `profiles.full_name` takes precedence when the workspace loads. The
 * name is never derived from the email address.
 */
export async function getDashboardViewer(): Promise<DashboardViewer | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;
  try {
    const result = await withTimeout(supabase.auth.getClaims(), AUTH_CHECK_TIMEOUT_MS, null);
    const claims = result?.data?.claims;
    if (claims?.sub && !result?.error) {
      const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
      const email = typeof claims.email === 'string' ? claims.email : '';
      const fullName = typeof metadata.full_name === 'string' ? metadata.full_name.trim().slice(0, 120) : '';
      const accountType = metadata.account_type === 'hr' ? ('hr' as const) : undefined;
      return { kind: 'account', userId: claims.sub, email, fullName, ...(accountType ? { accountType } : {}) };
    }
  } catch {
    // Treated as not signed in.
  }
  return null;
}
