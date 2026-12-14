import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_COOKIE_NAME, isDemoCookieValue } from './lib/auth/demo-mode';
import { isDashboardPath } from './lib/auth/redirects';
import { refreshSupabaseSession } from './lib/supabase/proxy-session';

/**
 * Next.js 16 proxy (formerly middleware).
 * - Refreshes Supabase session cookies on dashboard and password-reset pages.
 * - Allows /dashboard/* only with a verified Supabase session or the Demo
 *   Student Workspace cookie; everyone else is sent to /login/?next=...
 * The dashboard layout repeats this check on the server (defence in depth).
 */
export async function proxy(request: NextRequest) {
  const { response, hasUser } = await refreshSupabaseSession(request);
  const { pathname, search } = request.nextUrl;

  if (isDashboardPath(pathname)) {
    const isDemo = isDemoCookieValue(request.cookies.get(DEMO_COOKIE_NAME)?.value);
    if (!hasUser && !isDemo) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login/';
      loginUrl.search = '';
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      const redirect = NextResponse.redirect(loginUrl);
      response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
      return redirect;
    }
  }

  return response;
}

export const config = {
  matcher: ['/dashboard', '/dashboard/:path*', '/reset-password', '/reset-password/:path*'],
};
