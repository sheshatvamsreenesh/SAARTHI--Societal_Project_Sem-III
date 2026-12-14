/**
 * Demo Student Workspace mode.
 *
 * The demo workspace is a presentation fallback that shows clearly labelled
 * sample data without a Supabase account. Entering it sets this httpOnly
 * cookie (via the /auth/demo route); the dashboard proxy accepts either a
 * valid Supabase session or this cookie. It never grants access to any
 * real user's data.
 */
export const DEMO_COOKIE_NAME = 'saarthi_demo_workspace';
export const DEMO_COOKIE_VALUE = '1';
export const DEMO_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 12;

export function isDemoCookieValue(value: string | undefined): boolean {
  return value === DEMO_COOKIE_VALUE;
}
