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

  const supabase = await createSupabaseServerClient();
  if (supabase) {
    try {
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) return NextResponse.redirect(new URL(next, request.url));
      } else if (tokenHash && typeParam && EMAIL_OTP_TYPES.includes(typeParam)) {
        const { error } = await supabase.auth.verifyOtp({ type: typeParam, token_hash: tokenHash });
        if (!error) return NextResponse.redirect(new URL(next, request.url));
      }
    } catch {
      // Fall through to the friendly error redirect below.
    }
  }

  const failure = isRecovery ? '/forgot-password/?error=link_expired' : '/login/?error=link_invalid';
  return NextResponse.redirect(new URL(failure, request.url));
}
