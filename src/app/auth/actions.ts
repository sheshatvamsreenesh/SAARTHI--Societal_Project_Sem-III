'use server';

import { cookies, headers } from 'next/headers';
import { DEFAULT_AFTER_LOGIN_PATH, safeNextPath } from '../../lib/auth/redirects';
import { landingPath, readAccountRole, ROLE_MESSAGES } from '../../lib/auth/role';
import { createSupabaseServerClient } from '../../lib/supabase/server';

/**
 * Server Actions behind the existing SAARTHI auth forms.
 * Every action validates its own input: Server Actions are public endpoints.
 */
export interface AuthActionResult {
  ok: boolean;
  /** Shown in the existing notice box on the auth card. */
  message?: string;
  /** Full-page navigation target after success. */
  redirectTo?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

// Copy kept from the original UI for when Supabase is not configured.
const NOT_CONFIGURED = {
  login:
    'Authentication service not connected: Sign-in requires a configured backend authentication endpoint. Please contact the project administrator.',
  register:
    'Registration backend not connected: Account creation requires a configured backend authentication endpoint. Please contact the project administrator.',
  reset:
    'Password reset service not connected: Reset email delivery requires an active backend authentication provider.',
};

const UNREACHABLE =
  'Unable to reach the authentication service right now. Please try again in a moment.';

function asString(value: unknown, maxLength = 320): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

function friendlyAuthError(error: unknown): string {
  const err = (error ?? {}) as { code?: string; status?: number; message?: string; name?: string };
  switch (err.code) {
    case 'invalid_credentials':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'email_not_confirmed':
      return 'Please confirm your email address before logging in. Check your inbox (and spam folder) for the confirmation link.';
    case 'user_already_exists':
    case 'email_exists':
      return 'An account with this email address already exists. Please log in instead.';
    case 'weak_password':
      return 'Please choose a stronger password (at least 8 characters, mixing letters and numbers).';
    case 'same_password':
      return 'Your new password must be different from your current password.';
    case 'email_address_invalid':
      return 'This email address cannot be used. Please enter a different email address.';
    case 'signup_disabled':
      return 'New registrations are currently disabled. Please contact the project administrator.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts in a short time. Please wait a minute and try again.';
  }
  if (err.status === 429) {
    return 'Too many attempts in a short time. Please wait a minute and try again.';
  }
  if (!err.status || err.name === 'AuthRetryableFetchError') return UNREACHABLE;
  return 'Something went wrong while contacting the authentication service. Please try again.';
}

async function requestOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get('origin');
  if (origin) return origin;
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export async function signInWithPassword(input: {
  email: string;
  password: string;
  next?: string;
}): Promise<AuthActionResult> {
  const email = asString(input?.email).trim().toLowerCase();
  const password = asString(input?.password, 128);
  if (!EMAIL_PATTERN.test(email) || password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, message: 'Please enter a valid email address and password.' };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: NOT_CONFIGURED.login };

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, message: friendlyAuthError(error) };
    // The student login accepts student accounts only. The role comes from the
    // account and the database, never from the form.
    const role = await readAccountRole(supabase, data.user?.user_metadata?.account_type);
    if (role === 'hr' || role === 'unknown') {
      await supabase.auth.signOut({ scope: 'local' });
      return { ok: false, message: role === 'hr' ? ROLE_MESSAGES.hrAtStudentLogin : ROLE_MESSAGES.unavailable };
    }
    return { ok: true, redirectTo: landingPath(role, safeNextPath(asString(input?.next, 512))) };
  } catch (error) {
    return { ok: false, message: friendlyAuthError(error) };
  }
}

export async function signUpWithPassword(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<AuthActionResult> {
  const fullName = asString(input?.fullName, 120).trim();
  const email = asString(input?.email).trim().toLowerCase();
  const password = asString(input?.password, 128);
  if (fullName.length < 2 || !EMAIL_PATTERN.test(email) || password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, message: 'Please complete all fields with valid details.' };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: NOT_CONFIGURED.register };

  try {
    const origin = await requestOrigin();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${origin}/auth/callback/?next=${encodeURIComponent(DEFAULT_AFTER_LOGIN_PATH)}`,
      },
    });
    if (error) return { ok: false, message: friendlyAuthError(error) };

    if (data.session) {
      // Email confirmation is disabled: the student is signed in immediately.
      return { ok: true, redirectTo: DEFAULT_AFTER_LOGIN_PATH };
    }
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { ok: false, message: friendlyAuthError({ code: 'user_already_exists' }) };
    }
    return {
      ok: true,
      message:
        'Account created. Please check your inbox and click the confirmation link, then log in.',
    };
  } catch (error) {
    return { ok: false, message: friendlyAuthError(error) };
  }
}

export async function requestPasswordReset(input: { email: string }): Promise<AuthActionResult> {
  const email = asString(input?.email).trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: NOT_CONFIGURED.reset };

  try {
    const origin = await requestOrigin();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback/?next=${encodeURIComponent('/reset-password/')}`,
    });
    // Do not reveal whether an account exists; only surface rate limits / outages.
    if (error && (error.status === 429 || !error.status)) {
      return { ok: false, message: friendlyAuthError(error) };
    }
  } catch (error) {
    return { ok: false, message: friendlyAuthError(error) };
  }

  return {
    ok: true,
    message:
      'If an account exists for this email, password reset instructions have been sent. Please open the link in this same browser.',
  };
}

export async function updatePassword(input: { password: string }): Promise<AuthActionResult> {
  const password = asString(input?.password, 128);
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, message: 'Password must be at least 8 characters long.' };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: NOT_CONFIGURED.reset };

  try {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      return {
        ok: false,
        message:
          'Your password reset link has expired or is invalid. Please request a new reset link from the Forgot Password page.',
      };
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, message: friendlyAuthError(error) };
    const role = await readAccountRole(supabase, data.user.user_metadata?.account_type);
    return { ok: true, redirectTo: landingPath(role, DEFAULT_AFTER_LOGIN_PATH) };
  } catch (error) {
    return { ok: false, message: friendlyAuthError(error) };
  }
}

/** Ends the Supabase session (if any). */
export async function signOut(): Promise<AuthActionResult> {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    let failed = false;
    try {
      const { error } = await supabase.auth.signOut();
      failed = Boolean(error);
    } catch {
      failed = true;
    }
    if (failed) {
      // Auth server unreachable: still clear this browser's session cookies.
      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch {
        // Nothing more to do.
      }
    }
  }
  const cookieStore = await cookies();
  cookieStore
    .getAll()
    .filter((cookie) => cookie.name.startsWith('sb-') && cookie.name.includes('-auth-token'))
    .forEach((cookie) => cookieStore.delete(cookie.name));
  return { ok: true, redirectTo: '/' };
}
