import 'server-only';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getAccountSession } from '../workspace/session';
import type { HrAccountStatus } from './types';

export type HrState =
  | { kind: 'signed_out' }
  | { kind: 'not_configured' }
  | { kind: 'not_hr' }
  | { kind: 'email_not_verified'; email: string }
  | { kind: 'public_email'; email: string }
  | { kind: 'invalid_details'; email: string }
  | { kind: 'unavailable'; email: string }
  | { kind: 'account'; supabase: SupabaseClient; userId: string; email: string; status: HrAccountStatus };

/** Maps a database exception raised by the HR functions to its code. */
export function hrErrorCode(error: { message?: string } | null | undefined): string {
  const match = /(NOT_AUTHENTICATED|NOT_HR_ACCOUNT|EMAIL_NOT_VERIFIED|PUBLIC_EMAIL_DOMAIN|INVALID_COMPANY_DETAILS|HR_NOT_APPROVED|APPLICATION_NOT_FOUND|INVALID_STATUS|NOT_COMPANY_OWNER|INVALID_COMPANY_STATUS|NOT_ADMIN|INVALID_DECISION|SELF_REVIEW_FORBIDDEN|INTERVIEW_DETAILS_REQUIRED|INTERVIEW_LINK_INVALID|INTERVIEW_IN_PAST|COMPANY_NOT_FOUND|RECRUITER_NOT_FOUND)/.exec(
    error?.message ?? ''
  );
  return match?.[1] ?? 'UNKNOWN';
}

/**
 * Session-backed HR state for the signed-in user. The role and company status
 * come from the database (hr_account_status(), under the user's own session),
 * never from anything the browser sends.
 */
export async function getHrState(): Promise<HrState> {
  const session = await getAccountSession();
  if (!session) return { kind: 'signed_out' };
  const { data, error } = await session.supabase.rpc('hr_account_status');
  if (error) {
    switch (hrErrorCode(error)) {
      case 'NOT_HR_ACCOUNT':
        return { kind: 'not_hr' };
      case 'EMAIL_NOT_VERIFIED':
        return { kind: 'email_not_verified', email: session.email };
      case 'PUBLIC_EMAIL_DOMAIN':
        return { kind: 'public_email', email: session.email };
      case 'INVALID_COMPANY_DETAILS':
        return { kind: 'invalid_details', email: session.email };
      default:
        // Includes the HR migration not being applied yet.
        return { kind: 'unavailable', email: session.email };
    }
  }
  return { kind: 'account', supabase: session.supabase, userId: session.userId, email: session.email, status: data as HrAccountStatus };
}

/** For HR portal pages: approved company + approved membership, otherwise redirect. */
export async function requireApprovedHr() {
  const state = await getHrState();
  if (state.kind === 'signed_out') redirect('/hr/login/');
  if (state.kind === 'not_hr') {
    const session = await getAccountSession();
    const { data: isAdmin } = session ? await session.supabase.rpc('is_platform_admin') : { data: false };
    if (isAdmin === true) redirect('/hr/admin/');
  }
  if (state.kind !== 'account' || !state.status.approved) redirect('/hr/verification-pending/');
  return state;
}
