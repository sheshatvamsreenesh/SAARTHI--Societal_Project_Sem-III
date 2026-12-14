import 'server-only';
import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '../supabase/server';
import { DEMO_COOKIE_NAME, isDemoCookieValue } from './demo-mode';
import { AUTH_CHECK_TIMEOUT_MS, withTimeout } from './timeout';

import type { DashboardViewer } from './viewer-types';

export type { DashboardViewer };

/**
 * Who is viewing the dashboard: a verified Supabase user, the Demo Student
 * Workspace, or nobody (null). A real session always takes precedence.
 */
export async function getDashboardViewer(): Promise<DashboardViewer | null> {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    try {
      const result = await withTimeout(supabase.auth.getClaims(), AUTH_CHECK_TIMEOUT_MS, null);
      const claims = result?.data?.claims;
      if (claims?.sub && !result?.error) {
        const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
        const email = typeof claims.email === 'string' ? claims.email : '';
        const fullName =
          typeof metadata.full_name === 'string' && metadata.full_name.trim()
            ? metadata.full_name.trim()
            : email.split('@')[0] || 'Student';
        return { kind: 'account', userId: claims.sub, email, fullName };
      }
    } catch {
      // Fall through to demo / anonymous.
    }
  }

  const cookieStore = await cookies();
  if (isDemoCookieValue(cookieStore.get(DEMO_COOKIE_NAME)?.value)) {
    return { kind: 'demo' };
  }
  return null;
}
