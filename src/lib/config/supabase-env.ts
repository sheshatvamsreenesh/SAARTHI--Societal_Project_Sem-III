/**
 * Public Supabase configuration.
 *
 * Both values are safe to expose to the browser. They are read with literal
 * `process.env.NEXT_PUBLIC_*` references so Next.js can inline them at build
 * time. Uses the publishable key format (`sb_publishable_...`), not the
 * legacy anon key.
 */
import { DEMO_SUPABASE } from './data-source';

export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
}

export function readSupabasePublicConfig(): SupabasePublicConfig | null {
  if (process.env.SAARTHI_DATA_SOURCE === 'demo') return DEMO_SUPABASE;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

/** True when Supabase is configured; otherwise the app stays in demo mode. */
export function isSupabaseConfigured(): boolean {
  return readSupabasePublicConfig() !== null;
}

export function getSupabasePublicConfig(): SupabasePublicConfig {
  const config = readSupabasePublicConfig();
  if (!config) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    );
  }
  return config;
}
