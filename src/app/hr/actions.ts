'use server';

import { headers } from 'next/headers';
import { getHrState, hrErrorCode } from '../../lib/hr/session';
import { domainsMatch, isPlausibleDomain, isPublicEmailDomain, normalizeDomain } from '../../lib/hr/domain';
import { EMPLOYMENT_TYPES, RECRUITMENT_STATUSES, WORK_MODES, type OpportunityStatus, type RecruitmentStatus } from '../../lib/hr/types';
import { landingPath, readAccountRole, ROLE_MESSAGES } from '../../lib/auth/role';
import { todayInIndia } from '../../lib/dates';
import { getAccountSession } from '../../lib/workspace/session';
import { createSupabaseServerClient } from '../../lib/supabase/server';

/**
 * Server Actions for the HR portal. Server Actions are public endpoints, so
 * each one validates its input and re-checks the session. Authorization is
 * enforced again in the database (RLS + SECURITY DEFINER checks): an
 * unapproved or foreign company is refused there even if a check here were
 * bypassed.
 */
export type HrActionResult<T = undefined> =
  | { ok: true; data: T; message?: string; error?: undefined }
  | { ok: false; error: string; data?: undefined; message?: undefined };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC = 'Something went wrong. Please try again.';
const NOT_APPROVED = 'Your company is not approved yet. Recruiting tools unlock after SAARTHI approves your company.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPPORTUNITY_ID = /^co-[a-f0-9]{32}$/;

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ').trim().slice(0, max) : '';
}

function skillList(value: unknown): string[] {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
  return Array.from(new Map(raw.map((s) => text(s, 60)).filter(Boolean).map((s) => [s.toLowerCase(), s])).values()).slice(0, 20);
}

async function requestOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get('origin');
  if (origin) return origin;
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/* ------------------------------ Registration ------------------------------ */

export interface HrRegistrationInput {
  fullName: string;
  email: string;
  password: string;
  companyName: string;
  companyWebsite: string;
  designation: string;
  phone: string;
}

/** Validates HR registration fields; shared by the form (instant feedback) and the server action. */
export async function validateHrRegistration(input: HrRegistrationInput): Promise<Record<string, string>> {
  const errors: Record<string, string> = {};
  const email = text(input?.email, 320).toLowerCase();
  const emailDomain = normalizeDomain(email);
  const websiteDomain = normalizeDomain(text(input?.companyWebsite, 300));
  if (text(input?.fullName, 120).length < 2) errors.fullName = 'Please enter your full name.';
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Please enter a valid official email address.';
  else if (isPublicEmailDomain(emailDomain))
    errors.email = 'Personal email providers (Gmail, Yahoo, Outlook, Hotmail and similar) are not accepted. Use your official company email.';
  if (typeof input?.password !== 'string' || input.password.length < 8) errors.password = 'Password must be at least 8 characters long.';
  if (text(input?.companyName, 160).length < 2) errors.companyName = 'Please enter your company name.';
  if (!isPlausibleDomain(websiteDomain)) errors.companyWebsite = 'Please enter your company website, e.g. https://www.company.com';
  if (text(input?.designation, 120).length < 2) errors.designation = 'Please enter your designation.';
  if (!/^[+0-9][0-9 ()-]{6,19}$/.test(text(input?.phone, 30))) errors.phone = 'Please enter a valid contact number.';
  return errors;
}

export async function hrSignUp(input: HrRegistrationInput): Promise<HrActionResult<{ domainMatch: boolean }>> {
  const errors = await validateHrRegistration(input);
  const first = Object.values(errors)[0];
  if (first) return { ok: false, error: first };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Registration backend not connected. Please contact the project administrator.' };

  const email = text(input.email, 320).toLowerCase();
  const website = text(input.companyWebsite, 300);
  const domainMatch = domainsMatch(normalizeDomain(email), normalizeDomain(website));
  try {
    const origin = await requestOrigin();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password.slice(0, 128),
      options: {
        // account_type grants nothing by itself: company approval is manual (see the HR migration).
        data: {
          full_name: text(input.fullName, 120),
          account_type: 'hr',
          company_name: text(input.companyName, 160),
          company_website: website,
          designation: text(input.designation, 120),
          phone: text(input.phone, 30),
        },
        emailRedirectTo: `${origin}/auth/callback/?next=${encodeURIComponent('/hr/verification-pending/')}`,
      },
    });
    if (error) {
      if (error.code === 'user_already_exists' || error.code === 'email_exists') {
        return { ok: false, error: 'An account with this email already exists. Please log in instead.' };
      }
      if (error.status === 429) return { ok: false, error: 'Too many attempts. Please wait a minute and try again.' };
      return { ok: false, error: 'Registration failed. Please check your details and try again.' };
    }
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { ok: false, error: 'An account with this email already exists. Please log in instead.' };
    }
    if (data.session) {
      // Email confirmation is switched off in this Supabase project. The HR
      // portal still requires a verified email before a company is created.
      await supabase.auth.signOut({ scope: 'local' });
    }
  } catch {
    return { ok: false, error: 'Unable to reach the authentication service right now. Please try again.' };
  }
  return { ok: true, data: { domainMatch } };
}

export async function hrSignIn(input: { email: string; password: string }): Promise<HrActionResult<{ redirectTo: string }>> {
  const email = text(input?.email, 320).toLowerCase();
  const password = typeof input?.password === 'string' ? input.password.slice(0, 128) : '';
  if (!EMAIL_PATTERN.test(email) || password.length < 8) return { ok: false, error: 'Please enter a valid email address and password.' };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Authentication service not connected. Please contact the project administrator.' };
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.code === 'email_not_confirmed') {
        return { ok: false, error: 'Please verify your official email first: open the confirmation link we sent you, then log in.' };
      }
      if (error.code === 'invalid_credentials') return { ok: false, error: 'Incorrect email or password.' };
      return { ok: false, error: 'Sign-in failed. Please try again.' };
    }
    // Only recruiters and SAARTHI administrators may use this login (checked on the server).
    const role = await readAccountRole(supabase, data.user?.user_metadata?.account_type);
    if (role === 'student' || role === 'unknown') {
      await supabase.auth.signOut({ scope: 'local' });
      return { ok: false, error: role === 'student' ? ROLE_MESSAGES.studentAtHrLogin : ROLE_MESSAGES.unavailable };
    }
    return { ok: true, data: { redirectTo: landingPath(role, '/hr/dashboard/') } };
  } catch {
    return { ok: false, error: 'Unable to reach the authentication service right now. Please try again.' };
  }
}

/* ------------------------------ Company ----------------------------------- */

export async function submitCompanyForReview(input: { industry: string; description: string; location: string }): Promise<HrActionResult> {
  const session = await getAccountSession();
  if (!session) return { ok: false, error: 'Your session has expired. Please log in again.' };
  const industry = text(input?.industry, 120);
  const description = text(input?.description, 2000);
  const location = text(input?.location, 160);
  if (industry.length < 2 || description.length < 20 || location.length < 2) {
    return { ok: false, error: 'Please add the industry, location and a description of at least 20 characters.' };
  }
  const { error } = await session.supabase.rpc('hr_submit_company_for_review', {
    p_industry: industry,
    p_description: description,
    p_location: location,
  });
  if (error) {
    const code = hrErrorCode(error);
    if (code === 'NOT_COMPANY_OWNER') return { ok: false, error: 'Only the recruiter who registered the company can submit it for review.' };
    if (code === 'INVALID_COMPANY_STATUS') return { ok: false, error: 'This company has already been reviewed.' };
    return { ok: false, error: GENERIC };
  }
  return { ok: true, data: undefined, message: 'Submitted. SAARTHI will review your company manually.' };
}

export async function updateCompanyProfile(input: { industry: string; description: string; location: string }): Promise<HrActionResult> {
  const state = await getHrState();
  if (state.kind !== 'account' || !state.status.approved) return { ok: false, error: NOT_APPROVED };
  const industry = text(input?.industry, 120);
  const description = text(input?.description, 2000);
  const location = text(input?.location, 160);
  if (industry.length < 2 || description.length < 20 || location.length < 2) {
    return { ok: false, error: 'Please add the industry, location and a description of at least 20 characters.' };
  }
  const { data, error } = await state.supabase
    .from('companies')
    .update({ industry, description, location })
    .eq('id', state.status.company.id)
    .select('id');
  if (error || !data?.length) return { ok: false, error: GENERIC };
  return { ok: true, data: undefined, message: 'Company profile saved.' };
}

/* ---------------------------- Opportunities -------------------------------- */

export interface OpportunityInput {
  id?: string;
  title: string;
  description: string;
  category: string;
  mandatorySkills: string[] | string;
  preferredSkills: string[] | string;
  experience: string;
  qualification: string;
  location: string;
  workMode: string;
  employmentType: string;
  stipendOrCtc: string;
  applicationDeadline: string;
  status: OpportunityStatus;
}

export async function saveOpportunity(input: OpportunityInput): Promise<HrActionResult<{ id: string }>> {
  const state = await getHrState();
  if (state.kind !== 'account' || !state.status.approved) return { ok: false, error: NOT_APPROVED };

  const title = text(input?.title, 160);
  const status: OpportunityStatus = (['draft', 'published', 'closed'] as const).includes(input?.status) ? input.status : 'draft';
  const deadline = text(input?.applicationDeadline, 10);
  if (title.length < 3) return { ok: false, error: 'Please enter a job title (at least 3 characters).' };
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return { ok: false, error: 'Please enter a valid application deadline.' };
  const mandatory = skillList(input?.mandatorySkills);
  const description = text(input?.description, 6000);
  if (status === 'published') {
    if (description.length < 30) return { ok: false, error: 'Add a description of at least 30 characters before publishing.' };
    if (!mandatory.length) return { ok: false, error: 'Add at least one required skill before publishing.' };
    if (deadline && deadline < todayInIndia()) return { ok: false, error: 'The application deadline is in the past.' };
  }

  const row = {
    title,
    description,
    category: text(input?.category, 80) || 'Other Opportunities',
    mandatory_skills: mandatory,
    preferred_skills: skillList(input?.preferredSkills),
    experience: text(input?.experience, 120),
    qualification: text(input?.qualification, 300),
    location: text(input?.location, 160),
    work_mode: (WORK_MODES as readonly string[]).includes(input?.workMode) ? input.workMode : 'Not Specified',
    employment_type: (EMPLOYMENT_TYPES as readonly string[]).includes(input?.employmentType) ? input.employmentType : 'Full-Time',
    stipend_or_ctc: text(input?.stipendOrCtc, 120),
    application_deadline: deadline || null,
    status,
  };

  if (input?.id) {
    if (!OPPORTUNITY_ID.test(input.id)) return { ok: false, error: 'Unknown opportunity.' };
    const { data, error } = await state.supabase.from('company_opportunities').update(row).eq('id', input.id).select('id');
    if (error || !data?.length) return { ok: false, error: 'This opportunity could not be saved. It may belong to another company.' };
    return { ok: true, data: { id: input.id } };
  }
  const { data, error } = await state.supabase
    .from('company_opportunities')
    .insert({ ...row, company_id: state.status.company.id })
    .select('id')
    .single();
  if (error || !data) return { ok: false, error: GENERIC };
  return { ok: true, data: { id: data.id as string } };
}

export async function setOpportunityStatus(input: { id: string; status: OpportunityStatus }): Promise<HrActionResult> {
  const state = await getHrState();
  if (state.kind !== 'account' || !state.status.approved) return { ok: false, error: NOT_APPROVED };
  if (!OPPORTUNITY_ID.test(input?.id ?? '') || !['draft', 'published', 'closed'].includes(input?.status)) {
    return { ok: false, error: 'Unknown opportunity.' };
  }
  if (input.status === 'published') {
    const { data: current } = await state.supabase
      .from('company_opportunities')
      .select('description, mandatory_skills, application_deadline')
      .eq('id', input.id)
      .maybeSingle();
    if (!current) return { ok: false, error: 'Unknown opportunity.' };
    if ((current.description ?? '').length < 30 || !(current.mandatory_skills ?? []).length) {
      return { ok: false, error: 'Add a description (30+ characters) and at least one required skill before publishing.' };
    }
    if (current.application_deadline && current.application_deadline < todayInIndia()) {
      return { ok: false, error: 'Update the application deadline before publishing again.' };
    }
  }
  const { data, error } = await state.supabase.from('company_opportunities').update({ status: input.status }).eq('id', input.id).select('id');
  if (error || !data?.length) return { ok: false, error: GENERIC };
  return { ok: true, data: undefined };
}

export async function deleteDraftOpportunity(input: { id: string }): Promise<HrActionResult> {
  const state = await getHrState();
  if (state.kind !== 'account' || !state.status.approved) return { ok: false, error: NOT_APPROVED };
  if (!OPPORTUNITY_ID.test(input?.id ?? '')) return { ok: false, error: 'Unknown opportunity.' };
  const { data, error } = await state.supabase.from('company_opportunities').delete().eq('id', input.id).eq('status', 'draft').select('id');
  if (error || !data?.length) return { ok: false, error: 'Only drafts can be deleted. Close a published opportunity instead.' };
  return { ok: true, data: undefined };
}

/* ------------------------------ Candidates -------------------------------- */

export async function setApplicationReview(input: {
  applicationId: string;
  status: RecruitmentStatus;
  notes: string;
}): Promise<HrActionResult<{ status: RecruitmentStatus; notes: string; updatedAt: string }>> {
  const session = await getAccountSession();
  if (!session) return { ok: false, error: 'Your session has expired. Please log in again.' };
  if (!UUID.test(input?.applicationId ?? '') || !(RECRUITMENT_STATUSES as readonly string[]).includes(input?.status)) {
    return { ok: false, error: 'Invalid recruitment status.' };
  }
  const { data, error } = await session.supabase.rpc('hr_set_application_review', {
    p_application_id: input.applicationId,
    p_status: input.status,
    p_notes: text(input?.notes, 4000),
  });
  if (error) {
    const code = hrErrorCode(error);
    if (code === 'HR_NOT_APPROVED') return { ok: false, error: NOT_APPROVED };
    if (code === 'APPLICATION_NOT_FOUND') return { ok: false, error: 'Application not found.' };
    return { ok: false, error: GENERIC };
  }
  return { ok: true, data: data as { status: RecruitmentStatus; notes: string; updatedAt: string }, message: 'Recruitment status saved.' };
}

/* -------------------------- Platform administrator ------------------------ */

const ADMIN_ERRORS: Record<string, string> = {
  NOT_ADMIN: 'Administrator access required.',
  SELF_REVIEW_FORBIDDEN: 'You cannot review your own company or membership.',
};

export async function adminReviewCompany(input: { companyId: string; decision: 'approved' | 'rejected' | 'under_review'; note: string }): Promise<HrActionResult> {
  const session = await getAccountSession();
  if (!session) return { ok: false, error: 'Your session has expired. Please log in again.' };
  if (!UUID.test(input?.companyId ?? '') || !['approved', 'rejected', 'under_review'].includes(input?.decision)) {
    return { ok: false, error: 'Invalid decision.' };
  }
  const { error } = await session.supabase.rpc('admin_review_company', {
    p_company_id: input.companyId,
    p_decision: input.decision,
    p_note: text(input?.note, 1000),
  });
  if (error) return { ok: false, error: ADMIN_ERRORS[hrErrorCode(error)] ?? GENERIC };
  return { ok: true, data: undefined };
}

export async function adminReviewRecruiter(input: { userId: string; decision: 'approved' | 'rejected' | 'pending' }): Promise<HrActionResult> {
  const session = await getAccountSession();
  if (!session) return { ok: false, error: 'Your session has expired. Please log in again.' };
  if (!UUID.test(input?.userId ?? '') || !['approved', 'rejected', 'pending'].includes(input?.decision)) {
    return { ok: false, error: 'Invalid decision.' };
  }
  const { error } = await session.supabase.rpc('admin_review_recruiter', { p_user_id: input.userId, p_decision: input.decision });
  if (error) return { ok: false, error: ADMIN_ERRORS[hrErrorCode(error)] ?? GENERIC };
  return { ok: true, data: undefined };
}
