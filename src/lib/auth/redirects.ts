/**
 * Post-login redirect handling. Only same-site paths inside the areas a
 * signed-in student may land on are accepted, so `?next=` can never be used
 * as an open redirect.
 */
const ALLOWED_NEXT_PREFIXES = ['/dashboard', '/reset-password', '/hr'];

export const DEFAULT_AFTER_LOGIN_PATH = '/dashboard/';

export function safeNextPath(raw: string | null | undefined, fallback = DEFAULT_AFTER_LOGIN_PATH): string {
  if (!raw) return fallback;
  const value = raw.trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  const pathOnly = value.split(/[?#]/)[0];
  const allowed = ALLOWED_NEXT_PREFIXES.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`)
  );
  return allowed ? value : fallback;
}

export function isDashboardPath(pathname: string): boolean {
  return pathname === '/dashboard' || pathname.startsWith('/dashboard/');
}

/** HR pages that need a signed-in session (login, register and the status page do not). */
const HR_PUBLIC_PATHS = ['/hr/login', '/hr/register', '/hr/verification-pending'];

export function isHrPortalPath(pathname: string): boolean {
  if (pathname !== '/hr' && !pathname.startsWith('/hr/')) return false;
  return !HR_PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
