import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { readSupabasePublicConfig } from '../config/supabase-env';

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * Sessions live in cookies managed by @supabase/ssr. Returns null when
 * Supabase is not configured, so callers can fall back to demo behaviour.
 */
export async function createSupabaseServerClient() {
  const config = readSupabasePublicConfig();
  if (!config) return null;

  const cookieStore = await cookies();

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy refreshes the session cookies instead.
        }
      },
    },
  });
}
