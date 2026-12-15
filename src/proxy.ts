import { NextResponse, type NextRequest } from 'next/server';
import { isDashboardPath, isHrPortalPath } from './lib/auth/redirects';
import { refreshSupabaseSession } from './lib/supabase/proxy-session';

/**
 * Next.js 16 proxy (formerly middleware).
 * - Refreshes Supabase session cookies on dashboard and password-reset pages.
 * - Allows /dashboard/* only with a verified Supabase session; everyone else
 *   is sent to /login/?next=...
 * - Allows HR portal pages only with a verified session; others go to /hr/login/.
 * The dashboard and HR layouts repeat these checks on the server (defence in
 * depth), and the HR layout also checks company approval in the database.
 */
export async function proxy(request: NextRequest) {
  const { response, hasUser } = await refreshSupabaseSession(request);
  const { pathname, search } = request.nextUrl;

  if (isDashboardPath(pathname)) {
    if (!hasUser) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login/';
      loginUrl.search = '';
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      const redirect = NextResponse.redirect(loginUrl);
      response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
      return redirect;
    }
  }

  if (isHrPortalPath(pathname) && !hasUser) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/hr/login/';
    loginUrl.search = '';
    const redirect = NextResponse.redirect(loginUrl);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ['/dashboard', '/dashboard/:path*', '/reset-password', '/reset-password/:path*', '/hr', '/hr/:path*'],
};
