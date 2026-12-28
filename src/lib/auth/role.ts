import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Account role, decided on the server. The registration marker (auth metadata)
 * can be edited by the user, so the database membership is checked as well:
 * an account that belongs to a company is always an HR account.
 */
export type AccountRole = 'student' | 'hr' | 'admin' | 'unknown';

export const ROLE_MESSAGES = {
  hrAtStudentLogin: 'This is a recruiter (HR) account. Please log in through the HR Login page.',
  studentAtHrLogin: 'This is a student account. Please log in through the Student Login page. To recruit on SAARTHI, register a separate HR account.',
  unavailable: 'Your account type could not be checked right now. Please try again in a moment.',
};

export function decideRole(input: { accountType: unknown; companyId: unknown; isAdmin: unknown }): Exclude<AccountRole, 'unknown'> {
  if (input.accountType === 'hr' || (typeof input.companyId === 'string' && input.companyId)) return 'hr';
  return input.isAdmin === true ? 'admin' : 'student';
}

/** True when the HR database functions do not exist yet (migration not applied). */
const missingFunction = (error: { code?: string } | null) => error?.code === 'PGRST202' || error?.code === '42883';

export async function readAccountRole(supabase: SupabaseClient, accountType: unknown): Promise<AccountRole> {
  if (accountType === 'hr') return 'hr';
  try {
    const [company, admin] = await Promise.all([supabase.rpc('hr_my_company_id'), supabase.rpc('is_platform_admin')]);
    if ((company.error && !missingFunction(company.error)) || (admin.error && !missingFunction(admin.error))) return 'unknown';
    return decideRole({ accountType, companyId: company.data, isAdmin: admin.data });
  } catch {
    return 'unknown';
  }
}

/** Landing page after sign-in for a role. `next` is honoured only inside the role's own area. */
export function landingPath(role: AccountRole, next: string): string {
  if (role === 'hr') return next.startsWith('/hr') && !next.startsWith('/hr/admin') ? next : '/hr/dashboard/';
  if (role === 'admin') return next.startsWith('/hr') ? '/hr/admin/' : next;
  return next.startsWith('/hr') ? '/dashboard/' : next;
}
