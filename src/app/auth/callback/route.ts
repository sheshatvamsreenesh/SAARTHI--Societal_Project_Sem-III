import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '../../../lib/auth/redirects';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

const EMAIL_OTP_TYPES: EmailOtpType[] = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'];

/**
 * Target of Supabase email links (sign-up confirmation and password reset).
 * Supports the default PKCE `?code=` links and `?token_hash=&type=` links.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get('next'));
  const code = params.get('code');
  const tokenHash = params.get('token_hash');
  const typeParam = params.get('type') as EmailOtpType | null;
  const isRecovery = typeParam === 'recovery' || next.startsWith('/reset-password');

  let verifiedElsewhere = false;
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    try {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) return NextResponse.redirect(new URL(next, request.url));
        // Supabase only sends a code after it has accepted the link. Without this browser's
        // verifier the link was opened on another device: confirmed, but not signed in here.
        verifiedElsewhere = error.name === 'AuthPKCECodeVerifierMissingError' || error.code === 'pkce_code_verifier_not_found';
      } else if (tokenHash && typeParam && EMAIL_OTP_TYPES.includes(typeParam)) {
        const { error } = await supabase.auth.verifyOtp({ type: typeParam, token_hash: tokenHash });
        if (!error) return NextResponse.redirect(new URL(next, request.url));
      }
    } catch {
      // Fall through to the friendly error redirect below.
    }
  }

  const login = next.startsWith('/hr') ? '/hr/login/' : '/login/';
  const failure = isRecovery
    ? `/forgot-password/?error=${verifiedElsewhere ? 'other_browser' : 'link_expired'}`
    : `${login}?error=${verifiedElsewhere ? 'confirmed_elsewhere' : 'link_invalid'}`;
  return NextResponse.redirect(new URL(failure, request.url));
}
