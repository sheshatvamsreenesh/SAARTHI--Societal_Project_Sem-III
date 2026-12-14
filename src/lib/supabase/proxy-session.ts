import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { readSupabasePublicConfig } from '../config/supabase-env';
import { AUTH_CHECK_TIMEOUT_MS, withTimeout } from '../auth/timeout';

/**
 * Refreshes the Supabase session cookies for the current request (the
 * pattern recommended by @supabase/ssr) and reports whether the request
 * carries a verified signed-in user.
 */
export async function refreshSupabaseSession(
  request: NextRequest
): Promise<{ response: NextResponse; hasUser: boolean }> {
  let response = NextResponse.next({ request });
  const config = readSupabasePublicConfig();
  if (!config) return { response, hasUser: false };

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value)
        );
      },
    },
  });

  // getClaims() verifies the JWT (signature or Auth server), unlike getSession().
  let hasUser = false;
  try {
    const result = await withTimeout(supabase.auth.getClaims(), AUTH_CHECK_TIMEOUT_MS, null);
    hasUser = Boolean(result?.data?.claims?.sub) && !result?.error;
  } catch {
    hasUser = false;
  }

  return { response, hasUser };
}
