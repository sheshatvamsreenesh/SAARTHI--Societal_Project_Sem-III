import { NextResponse, type NextRequest } from 'next/server';
import {
  DEMO_COOKIE_MAX_AGE_SECONDS,
  DEMO_COOKIE_NAME,
  DEMO_COOKIE_VALUE,
} from '../../../lib/auth/demo-mode';
import { safeNextPath } from '../../../lib/auth/redirects';

/** Enters the Demo Student Workspace (presentation fallback) and opens the dashboard. */
export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get('next'));
  const target = new URL(next.startsWith('/dashboard') ? next : '/dashboard/', request.url);
  const response = NextResponse.redirect(target);
  response.cookies.set(DEMO_COOKIE_NAME, DEMO_COOKIE_VALUE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: DEMO_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}
