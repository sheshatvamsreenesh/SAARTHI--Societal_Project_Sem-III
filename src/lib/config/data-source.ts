/**
 * Which Supabase project a build uses.
 *
 * The open house branch always uses the isolated demo project, whatever the
 * hosting environment variables say. Every other branch uses its variables.
 */
export const DEMO_BRANCH = 'claude/loving-babbage-yjtu37';

/** Public demo project values (the publishable key is meant for browsers; row level security applies). */
export const DEMO_SUPABASE = {
  url: 'https://wvypjqaazedxfwwjvugu.supabase.co',
  publishableKey: 'sb_publishable_C0sNQRxFsBeQmLDtUIfRjQ_EGcFIz05',
};

export type DataSource = 'demo' | 'environment';

/** Decided once at build time. A hosted build that cannot tell its branch stops instead of guessing. */
export function resolveDataSource(branch: string | undefined, hosted: boolean): DataSource {
  const name = branch?.trim();
  if (hosted && !name) {
    throw new Error(
      'The Git branch is unknown, so the database cannot be chosen safely. Turn on "Automatically expose System Environment Variables" in Vercel.'
    );
  }
  return name === DEMO_BRANCH ? 'demo' : 'environment';
}
