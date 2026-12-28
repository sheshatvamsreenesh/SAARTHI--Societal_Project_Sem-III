'use server';

import { SAMPLE_LEARNING_RESOURCES } from '../../data/demoData';
import { applicationEligibilityStatus, analyseEligibility, carryOverClarifications, summarise } from '../../lib/eligibility/engine';
import { opportunitySnapshot } from '../../lib/opportunities/catalog';
import { isValidOpportunityId, resolveOpportunity } from '../../lib/opportunities/resolve';
import { SKILL_MATCH_THRESHOLD, assessmentReadiness } from '../../lib/eligibility/threshold';
import { FREE_LIMITS } from '../../lib/plans/config';
import { getPlanAccess } from '../../lib/plans/server';
import { currentParse } from '../../lib/resume/parse';
import { buildCareerPlan, type CareerPlan } from '../../lib/recommendations/career-plan';
import { loadAccountWorkspace, mapEligibility } from '../../lib/workspace/account-data';
import { getStudentSession } from '../../lib/workspace/session';
import type {
  AssessmentResult,
  EligibilityResult,
  LearningResource,
  LiveAssessmentSession,
  Opportunity,
  ParsedResume,
  RequirementCheck,
  StudentProfile,
  SubscriptionPlan,
} from '../../types/saarthi';

/**
 * Server Actions for signed-in students. Every action re-verifies the session,
 * validates its input and runs with the student's own Supabase session, so
 * Row Level Security keeps each student to their own rows.
 */

export type ActionResult<T = undefined> =
  | { ok: true; data: T; error?: undefined; code?: undefined }
  | { ok: false; error: string; data?: undefined; /** 'PREMIUM_REQUIRED': the UI offers the upgrade dialog. */ code?: 'PREMIUM_REQUIRED' };

const NOT_SIGNED_IN = 'Your session has expired. Please log in again.';
const GENERIC = 'Something went wrong while saving. Please try again.';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max) : '';
}

function safeUrl(value: unknown): string {
  const raw = text(value, 300);
  if (!raw) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString().slice(0, 300) : '';
  } catch {
    return '';
  }
}

function contextOf(input: { q?: unknown; l?: unknown }) {
  return { q: text(input.q, 80) || null, l: text(input.l, 60) || null };
}

/* ----------------------------- Profile ----------------------------------- */

export async function saveProfile(profile: StudentProfile): Promise<ActionResult> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!profile || typeof profile !== 'object') return { ok: false, error: 'Invalid profile.' };
  const fullName = text(profile.fullName, 120);
  if (fullName.length < 2) return { ok: false, error: 'Please enter your full name (at least 2 characters).' };

  const skills = Array.isArray(profile.skills)
    ? Array.from(new Set(profile.skills.map((s) => text(s, 60)).filter(Boolean))).slice(0, 40)
    : [];
  const { error } = await session.supabase
    .from('profiles')
    .update({
      full_name: fullName,
      phone: text(profile.phone, 30),
      city: text(profile.city, 80),
      state: text(profile.state, 80),
      degree: text(profile.degree, 120),
      branch: text(profile.branch, 120),
      institution: text(profile.institution, 160),
      graduation_year: text(profile.graduationYear, 10),
      cgpa: text(profile.cgpa, 20),
      career_goal: text(profile.careerGoal, 600),
      skills,
      linkedin_url: safeUrl(profile.linkedinUrl),
      github_url: safeUrl(profile.githubUrl),
    })
    .eq('id', session.userId);
  return error ? { ok: false, error: GENERIC } : { ok: true, data: undefined };
}

/* ------------------------- Saved opportunities ---------------------------- */

export async function setOpportunitySaved(input: {
  opportunityId: string;
  saved: boolean;
  q?: string;
  l?: string;
}): Promise<ActionResult> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!isValidOpportunityId(input?.opportunityId)) return { ok: false, error: 'Unknown opportunity.' };

  if (!input.saved) {
    const { error } = await session.supabase
      .from('saved_opportunities')
      .delete()
      .eq('opportunity_id', input.opportunityId);
    return error ? { ok: false, error: GENERIC } : { ok: true, data: undefined };
  }

  const opportunity = await resolveOpportunity(input.opportunityId, contextOf(input), session.supabase);
  if (!opportunity) return { ok: false, error: 'This listing is no longer available to save. Refresh the listings and try again.' };
  const { error } = await session.supabase
    .from('saved_opportunities')
    .upsert(
      { user_id: session.userId, opportunity_id: opportunity.id, opportunity: opportunitySnapshot(opportunity) },
      { onConflict: 'user_id,opportunity_id', ignoreDuplicates: true }
    );
  return error ? { ok: false, error: GENERIC } : { ok: true, data: undefined };
}

/* ----------------------------- Applications ------------------------------- */

type StudentSession = NonNullable<Awaited<ReturnType<typeof getStudentSession>>>;

const MIGRATION_NEEDED = 'Applications cannot be submitted yet: the latest database update has not been applied.';

const SUBMIT_ERRORS: Record<string, string> = {
  ALREADY_SUBMITTED: 'You have already submitted an application for this role.',
  RESUME_REQUIRED: 'Upload your resume before submitting this application.',
  ELIGIBILITY_REQUIRED: 'Check your latest resume against this role before submitting.',
  OPPORTUNITY_NOT_OPEN: 'This role has closed or its deadline has passed, so applications are no longer accepted.',
  NOT_STUDENT_ACCOUNT: 'Only student accounts can apply.',
  NOT_AUTHENTICATED: NOT_SIGNED_IN,
  INVALID_OPPORTUNITY: 'This listing could not be found.',
};

/** Everything the confirmation screen shows before an application is created. */
export interface ApplicationPreview {
  opportunityId: string;
  title: string;
  company: string;
  /** 'company': sent to the employer. 'sample': demo listing. 'external': only recorded, applied on the original site. */
  kind: 'company' | 'sample' | 'external';
  isDemo: boolean;
  submittedAt: string | null;
  contact: { fullName: string; email: string; phone: string };
  resume: { id: string; fileName: string; uploadedAt: string } | null;
  eligibility: { overall: EligibilityResult['overall']; metCount: number; missingCount: number; unclearCount: number } | null;
  assessment: { score: number; total: number; percentage: number; submittedAt: string } | null;
  /** Why it cannot be submitted yet; null when it can. */
  blocker: { code: 'RESUME_REQUIRED' | 'ELIGIBILITY_REQUIRED' | 'CLOSED' | 'ALREADY_SUBMITTED'; message: string } | null;
}

async function latestResume(session: StudentSession) {
  const { data } = await session.supabase
    .from('resumes')
    .select('id, file_name, created_at, extracted_text, parsed')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

/** Reads what would be submitted. Creates nothing. */
export async function previewApplication(input: { opportunityId: string; q?: string; l?: string }): Promise<ActionResult<ApplicationPreview>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!isValidOpportunityId(input?.opportunityId)) return { ok: false, error: 'Unknown opportunity.' };
  const opportunity = await resolveOpportunity(input.opportunityId, contextOf(input), session.supabase);
  if (!opportunity) return { ok: false, error: 'This listing could not be found.' };

  const [resume, profileRes, applicationRes, attemptRes] = await Promise.all([
    latestResume(session),
    session.supabase.from('profiles').select('full_name, email, phone').eq('id', session.userId).maybeSingle(),
    session.supabase.from('applications').select('*').eq('opportunity_id', opportunity.id).maybeSingle(),
    session.supabase
      .from('assessment_attempts')
      .select('score, total, percentage, submitted_at')
      .eq('opportunity_id', opportunity.id)
      .eq('status', 'submitted')
      .order('submitted_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const check = resume ? await refreshStoredCheck(session, opportunity, resume) : null;
  const kind = opportunity.source === 'company' ? 'company' : opportunity.source === 'jooble' ? 'external' : 'sample';
  const submittedAt = (applicationRes.data?.submitted_at as string | null | undefined) ?? null;
  const blocker: ApplicationPreview['blocker'] = submittedAt
    ? { code: 'ALREADY_SUBMITTED', message: SUBMIT_ERRORS.ALREADY_SUBMITTED }
    : opportunity.closed
    ? { code: 'CLOSED', message: SUBMIT_ERRORS.OPPORTUNITY_NOT_OPEN }
    : kind === 'external'
    ? null
    : !resume
    ? { code: 'RESUME_REQUIRED', message: SUBMIT_ERRORS.RESUME_REQUIRED }
    : !check
    ? { code: 'ELIGIBILITY_REQUIRED', message: SUBMIT_ERRORS.ELIGIBILITY_REQUIRED }
    : null;
  return {
    ok: true,
    data: {
      opportunityId: opportunity.id,
      title: opportunity.title,
      company: opportunity.company,
      kind,
      isDemo: Boolean(opportunity.isDemo),
      submittedAt,
      contact: {
        fullName: profileRes.data?.full_name ?? '',
        email: profileRes.data?.email || session.email,
        phone: profileRes.data?.phone ?? '',
      },
      resume: resume ? { id: resume.id, fileName: resume.file_name, uploadedAt: resume.created_at } : null,
      eligibility: check ? { overall: check.overall, metCount: check.metCount, missingCount: check.missingCount, unclearCount: check.unclearCount } : null,
      assessment: attemptRes.data
        ? {
            score: attemptRes.data.score ?? 0,
            total: attemptRes.data.total ?? 0,
            percentage: Number(attemptRes.data.percentage ?? 0),
            submittedAt: attemptRes.data.submitted_at ?? '',
          }
        : null,
      blocker,
    },
  };
}

/**
 * Creates the application. Called only by the Submit Application button on the
 * confirmation screen; the database freezes the resume extract, eligibility
 * result and assessment result that are sent.
 */
export async function submitApplication(input: {
  opportunityId: string;
  q?: string;
  l?: string;
  confirmed: true;
  /** What the confirmation screen showed. */
  resumeId: string | null;
  overall: EligibilityResult['overall'] | null;
}): Promise<ActionResult<{ submittedAt: string }>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (input?.confirmed !== true) return { ok: false, error: 'Confirm the details before submitting.' };
  const preview = await previewApplication(input);
  if (!preview.ok) return preview;
  if (preview.data.blocker) return { ok: false, error: preview.data.blocker.message };
  // Never send something other than what the student just confirmed.
  if (
    preview.data.kind !== 'external' &&
    ((preview.data.resume?.id ?? null) !== input.resumeId || (preview.data.eligibility?.overall ?? null) !== input.overall)
  ) {
    return { ok: false, error: 'Your resume or eligibility result changed since this screen was opened. Close it and review the details again.' };
  }
  const opportunity = await resolveOpportunity(input.opportunityId, contextOf(input), session.supabase);
  if (!opportunity) return { ok: false, error: 'This listing could not be found.' };
  const resume = await latestResume(session);
  const { data, error } = await session.supabase.rpc('submit_application', {
    p_opportunity_id: opportunity.id,
    p_opportunity: opportunitySnapshot(opportunity),
    p_module_id: opportunity.assessmentModuleId || null,
    // Resumes stored by an older parser are sent as the current parser reads them.
    p_parsed: resume ? currentParse(resume.parsed as ParsedResume, resume.extracted_text) : null,
  });
  if (error || !data) {
    const key = Object.keys(SUBMIT_ERRORS).find((k) => error?.message?.includes(k));
    if (key) return { ok: false, error: SUBMIT_ERRORS[key] };
    return { ok: false, error: error?.code === 'PGRST202' ? MIGRATION_NEEDED : GENERIC };
  }
  return { ok: true, data: { submittedAt: String((data as { submittedAt?: string }).submittedAt ?? '') } };
}

/* ------------------------------ Eligibility ------------------------------- */

/** Analyses a resume against a listing and stores the result (one row per resume and listing). */
async function analyseAndStore(
  session: StudentSession,
  opportunity: Opportunity,
  resume: { id: string; extracted_text: string | null; parsed: unknown }
): Promise<EligibilityResult | null> {
  const { data: previous } = await session.supabase
    .from('eligibility_checks')
    .select('clarifications, requirements')
    .eq('resume_id', resume.id)
    .eq('opportunity_id', opportunity.id)
    .maybeSingle();
  const clarifications = (previous?.clarifications ?? {}) as Record<string, string>;
  const previousRequirements = (Array.isArray(previous?.requirements) ? previous.requirements : []) as RequirementCheck[];

  // Student clarifications are never dropped: they move to renamed items or are kept as earlier notes.
  const first = analyseEligibility(opportunity, resume.extracted_text ?? '', resume.parsed as ParsedResume, {});
  const kept = carryOverClarifications(clarifications, previousRequirements, first.requirements);
  const analysis = { ...first, ...summarise(first.requirements, kept) };
  const { data: saved, error } = await session.supabase
    .from('eligibility_checks')
    .upsert(
      {
        user_id: session.userId,
        resume_id: resume.id,
        opportunity_id: opportunity.id,
        opportunity: opportunitySnapshot(opportunity),
        requirements: analysis.requirements,
        overall_status: analysis.overall,
        met_count: analysis.metCount,
        missing_count: analysis.missingCount,
        unclear_count: analysis.unclearCount,
        clarifications: kept,
      },
      { onConflict: 'user_id,resume_id,opportunity_id' }
    )
    .select('*')
    .single();
  if (error || !saved) return null;
  await updateUnsubmittedApplication(session, opportunity.id, analysis.overall);
  return mapEligibility(saved);
}

/**
 * For a listing the student has already checked: recalculates with the newest
 * resume, the current listing and the current rules. null = never checked.
 */
async function refreshStoredCheck(
  session: StudentSession,
  opportunity: Opportunity,
  resume: { id: string; extracted_text: string | null; parsed: unknown }
): Promise<EligibilityResult | null> {
  const { data } = await session.supabase.from('eligibility_checks').select('id').eq('opportunity_id', opportunity.id).limit(1).maybeSingle();
  return data ? analyseAndStore(session, opportunity, resume) : null;
}

export async function runEligibilityCheck(input: {
  opportunityId: string;
  q?: string;
  l?: string;
}): Promise<ActionResult<EligibilityResult>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!isValidOpportunityId(input?.opportunityId)) return { ok: false, error: 'Choose an opportunity first.' };

  // New checks always use the newest resume.
  const resume = await latestResume(session);
  if (!resume) return { ok: false, error: 'Resume not found. Upload it again.' };
  const opportunity = await resolveOpportunity(input.opportunityId, contextOf(input), session.supabase);
  if (!opportunity) return { ok: false, error: 'This listing could not be found. Refresh the listings and try again.' };

  // Free plan: a limited number of NEW listings per 24 hours. Re-checking a listing
  // already checked (for example with a new resume) is always allowed. Plan and trial are read from the database here.
  const access = await getPlanAccess(session);
  if (access.plan !== 'premium') {
    const { data: earlier } = await session.supabase.from('eligibility_checks').select('opportunity_id, created_at').limit(1000);
    const firstChecked = new Map<string, number>();
    for (const row of earlier ?? []) {
      const at = new Date(row.created_at).getTime();
      firstChecked.set(row.opportunity_id, Math.min(at, firstChecked.get(row.opportunity_id) ?? Infinity));
    }
    const since = Date.now() - 24 * 60 * 60 * 1000;
    const newToday = Array.from(firstChecked.values()).filter((at) => at >= since).length;
    if (!firstChecked.has(opportunity.id) && newToday >= FREE_LIMITS.eligibilityChecksPerDay) {
      return {
        ok: false,
        code: 'PREMIUM_REQUIRED',
        error: `Free plan limit reached: ${FREE_LIMITS.eligibilityChecksPerDay} new eligibility checks in 24 hours. Results you already have stay available. Premium (or the 3-day free trial) removes this limit.`,
      };
    }
  }

  const result = await analyseAndStore(session, opportunity, resume);
  return result ? { ok: true, data: result } : { ok: false, error: GENERIC };
}

/** Keeps a started application in step. Never creates one, and never changes a submitted one. */
async function updateUnsubmittedApplication(session: StudentSession, opportunityId: string, overall: EligibilityResult['overall']) {
  const { data: existing } = await session.supabase.from('applications').select('*').eq('opportunity_id', opportunityId).maybeSingle();
  if (!existing || existing.submitted_at) return;
  const laterStages = ['Assessment Pending', 'Assessment Completed', 'Skill Report Ready'];
  await session.supabase
    .from('applications')
    .update({
      eligibility_status: applicationEligibilityStatus(overall),
      stage: laterStages.includes(existing.stage) ? existing.stage : 'Resume Matched',
    })
    .eq('id', existing.id);
}

export async function saveClarification(input: {
  checkId: string;
  requirementId: string;
  note: string;
}): Promise<ActionResult<EligibilityResult>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!UUID.test(input?.checkId ?? '') || typeof input?.requirementId !== 'string') {
    return { ok: false, error: 'Invalid clarification.' };
  }
  const note = text(input.note, 400);

  const { data: row } = await session.supabase.from('eligibility_checks').select('*').eq('id', input.checkId).maybeSingle();
  if (!row) return { ok: false, error: 'Eligibility result not found.' };
  const requirements = (row.requirements ?? []) as RequirementCheck[];
  const target = requirements.find((r) => r.id === input.requirementId);
  if (!target || target.status !== 'Unclear') {
    return { ok: false, error: 'Only items marked Unclear can be clarified.' };
  }

  const clarifications = { ...((row.clarifications ?? {}) as Record<string, string>) };
  if (note) clarifications[target.id] = note;
  else delete clarifications[target.id];
  const summary = summarise(requirements, clarifications);

  const { data: saved, error } = await session.supabase
    .from('eligibility_checks')
    .update({ clarifications, overall_status: summary.overall })
    .eq('id', row.id)
    .select('*')
    .single();
  if (error || !saved) return { ok: false, error: GENERIC };

  await updateUnsubmittedApplication(session, row.opportunity_id, summary.overall);
  return { ok: true, data: mapEligibility(saved) };
}

/* -------------------------------- Resumes --------------------------------- */

export async function deleteResume(resumeId: string): Promise<ActionResult> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!UUID.test(resumeId ?? '')) return { ok: false, error: 'Invalid resume.' };
  const { data: row } = await session.supabase.from('resumes').select('id, storage_path').eq('id', resumeId).maybeSingle();
  if (!row) return { ok: false, error: 'Resume not found.' };
  await session.supabase.storage.from('resumes').remove([row.storage_path]);
  const { error } = await session.supabase.from('resumes').delete().eq('id', row.id);
  return error ? { ok: false, error: GENERIC } : { ok: true, data: undefined };
}

/** Short-lived signed URL so a student can open their own private resume file. */
export async function getResumeFileUrl(resumeId: string): Promise<ActionResult<string>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!UUID.test(resumeId ?? '')) return { ok: false, error: 'Invalid resume.' };
  const { data: row } = await session.supabase.from('resumes').select('storage_path').eq('id', resumeId).maybeSingle();
  if (!row) return { ok: false, error: 'Resume not found.' };
  const { data, error } = await session.supabase.storage.from('resumes').createSignedUrl(row.storage_path, 60);
  return error || !data?.signedUrl ? { ok: false, error: 'The file could not be opened.' } : { ok: true, data: data.signedUrl };
}

/* ---------------------------- Learning progress --------------------------- */

const RESOURCE_IDS = new Set(SAMPLE_LEARNING_RESOURCES.map((r) => r.id));
const RESOURCE_STATUSES: LearningResource['status'][] = ['Not Started', 'In Progress', 'Completed'];

export async function setLearningStatus(resourceId: string, status: LearningResource['status']): Promise<ActionResult> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!RESOURCE_IDS.has(resourceId) || !RESOURCE_STATUSES.includes(status)) return { ok: false, error: 'Invalid update.' };
  const { error } = await session.supabase
    .from('learning_progress')
    .upsert({ user_id: session.userId, resource_id: resourceId, status, updated_at: new Date().toISOString() });
  return error ? { ok: false, error: GENERIC } : { ok: true, data: undefined };
}

/* ------------------------------ Assessments ------------------------------- */

const ASSESSMENT_ERRORS: Record<string, string> = {
  ATTEMPT_LIMIT_REACHED: `Free plan limit reached: ${FREE_LIMITS.assessmentAttemptsPerDay} attempts per assessment in 24 hours. Try again later, or start the 3-day free trial or Premium for unlimited attempts.`,
  MODULE_NOT_FOUND: 'This assessment is not available.',
  MODULE_HAS_NO_QUESTIONS: 'This assessment has no questions yet.',
  ATTEMPT_NOT_FOUND: 'Assessment attempt not found.',
  ATTEMPT_ALREADY_SUBMITTED: 'This attempt was already submitted.',
  NOT_AUTHENTICATED: NOT_SIGNED_IN,
  NOT_STUDENT_ACCOUNT: 'Only student accounts can take assessments.',
  RESUME_REQUIRED: 'Upload your resume and check it against this role before taking its assessment.',
  ELIGIBILITY_REQUIRED: 'Check your latest resume against this role before taking its assessment.',
  SKILL_MATCH_BELOW_THRESHOLD: `Not Eligible: your resume must show at least ${SKILL_MATCH_THRESHOLD}% of the mandatory skills for this role.`,
  QUALIFICATION_NOT_MET: 'Not Eligible: a mandatory qualification for this role is not met. A high skill match does not replace it.',
  NO_RELEVANT_QUESTIONS: 'SAARTHI has no questions for the skills in this role yet, so its assessment cannot be started.',
};

function assessmentError(message: string | undefined): string {
  const key = Object.keys(ASSESSMENT_ERRORS).find((k) => message?.includes(k));
  return key ? ASSESSMENT_ERRORS[key] : 'The assessment service is unavailable. Please try again.';
}

export async function startAssessmentAttempt(input: {
  moduleId: string;
  opportunityId?: string | null;
}): Promise<ActionResult<LiveAssessmentSession>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (typeof input?.moduleId !== 'string' || !/^assess-[a-z0-9-]{1,40}$/.test(input.moduleId)) {
    return { ok: false, error: 'This assessment is not available.' };
  }
  if (input.opportunityId && !isValidOpportunityId(input.opportunityId)) return { ok: false, error: 'Unknown opportunity.' };
  const opportunityId = input.opportunityId || null;
  if (opportunityId) {
    // Recalculate with the newest resume and current rules first; the database then applies the threshold to that result.
    const [opportunity, resume] = await Promise.all([resolveOpportunity(opportunityId, {}, session.supabase), latestResume(session)]);
    if (!opportunity) return { ok: false, error: 'This listing could not be found.' };
    if (!resume) return { ok: false, error: ASSESSMENT_ERRORS.RESUME_REQUIRED };
    if (opportunity.assessmentModuleId !== input.moduleId) return { ok: false, error: 'This assessment does not belong to the selected role.' };
    const check = await refreshStoredCheck(session, opportunity, resume);
    if (!check) return { ok: false, error: ASSESSMENT_ERRORS.ELIGIBILITY_REQUIRED };
    const readiness = assessmentReadiness(check.requirements);
    if (!readiness.allowed) return { ok: false, error: readiness.message };
  }
  const { data, error } = await session.supabase.rpc('start_assessment', {
    p_module_id: input.moduleId,
    p_opportunity_id: opportunityId,
  });
  if (error || !data) {
    const limit = Boolean(error?.message?.includes('ATTEMPT_LIMIT_REACHED'));
    return { ok: false, error: assessmentError(error?.message), ...(limit ? { code: 'PREMIUM_REQUIRED' as const } : {}) };
  }
  return { ok: true, data: data as LiveAssessmentSession };
}

const PROCTOR_EVENTS = ['fullscreen_exit', 'tab_hidden', 'window_blur'] as const;
export type ProctorEvent = (typeof PROCTOR_EVENTS)[number];

/** Records that the student left fullscreen or switched away. The database counts events and closes the attempt at the limit. */
export async function recordAssessmentEvent(
  attemptId: string,
  type: ProctorEvent
): Promise<ActionResult<{ violationCount: number; violationLimit: number; closed: boolean }>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!UUID.test(attemptId ?? '') || !PROCTOR_EVENTS.includes(type)) return { ok: false, error: 'Invalid event.' };
  const { data, error } = await session.supabase.rpc('record_assessment_event', { p_attempt_id: attemptId, p_type: type });
  if (error || !data) return { ok: false, error: assessmentError(error?.message) };
  return { ok: true, data: data as { violationCount: number; violationLimit: number; closed: boolean } };
}

export async function submitAssessmentAttempt(input: {
  attemptId: string;
  answers: Record<string, number>;
}): Promise<ActionResult<AssessmentResult>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!UUID.test(input?.attemptId ?? '')) return { ok: false, error: 'Invalid attempt.' };

  // Only selected option positions are sent; the score is computed in the database.
  const answers: Record<string, number> = {};
  if (input.answers && typeof input.answers === 'object') {
    for (const [questionId, choice] of Object.entries(input.answers).slice(0, 50)) {
      if (/^[a-z0-9-]{1,40}$/i.test(questionId) && Number.isInteger(choice) && choice >= 0 && choice < 10) {
        answers[questionId] = choice;
      }
    }
  }
  const { data, error } = await session.supabase.rpc('submit_assessment', {
    p_attempt_id: input.attemptId,
    p_answers: answers,
  });
  if (error || !data) return { ok: false, error: assessmentError(error?.message) };
  return { ok: true, data: data as AssessmentResult };
}

export async function getAttemptReview(attemptId: string): Promise<ActionResult<AssessmentResult>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!UUID.test(attemptId ?? '')) return { ok: false, error: 'Invalid attempt.' };
  const { data } = await session.supabase
    .from('assessment_attempts')
    .select('id, module_id, score, total, percentage, skill_results, review, auto_submitted, submitted_at, status')
    .eq('id', attemptId)
    .maybeSingle();
  if (!data || data.status !== 'submitted') return { ok: false, error: 'Attempt not found.' };
  return {
    ok: true,
    data: {
      attemptId: data.id,
      moduleId: data.module_id,
      score: data.score ?? 0,
      total: data.total ?? 0,
      percentage: Number(data.percentage ?? 0),
      skillResults: data.skill_results ?? {},
      review: data.review ?? [],
      autoSubmitted: data.auto_submitted === true,
      submittedAt: data.submitted_at ?? '',
    },
  };
}

/* ------------------------- Simulated subscription ------------------------- */

export async function changeSimulatedPlan(plan: SubscriptionPlan): Promise<ActionResult<SubscriptionPlan>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (plan !== 'free' && plan !== 'premium') return { ok: false, error: 'Invalid plan.' };
  const { data, error } = await session.supabase.rpc('set_simulated_plan', { p_plan: plan });
  if (error) return { ok: false, error: 'The plan could not be changed. Simulated upgrades may be disabled for this project.' };
  return { ok: true, data: (data as SubscriptionPlan) ?? plan };
}

/* ------------------------------ Premium trial ----------------------------- */

const TRIAL_ERRORS: Record<string, string> = {
  TRIAL_ALREADY_USED: 'The free trial has already been used on this account.',
  ALREADY_PREMIUM: 'Your account already has Premium.',
  PROFILE_NOT_FOUND: 'Your profile could not be found. Please log in again.',
};

/** Starts the one-time 3-day Premium trial. Returns the trial end time. */
export async function startPremiumTrial(): Promise<ActionResult<string>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  const { data, error } = await session.supabase.rpc('start_premium_trial');
  if (error || !data) {
    const key = Object.keys(TRIAL_ERRORS).find((k) => error?.message?.includes(k));
    if (key) return { ok: false, error: TRIAL_ERRORS[key] };
    if (error?.message?.includes('start_premium_trial') || error?.code === 'PGRST202') {
      return { ok: false, error: 'The free trial is not available yet (the database update has not been applied).' };
    }
    return { ok: false, error: 'The trial could not be started. Please try again.' };
  }
  return { ok: true, data: String(data) };
}

/* -------------------------- Career preparation plan ----------------------- */

/** Premium only: recommendations built from the student's own results. Plan is checked here, on the server. */
export async function getCareerPlan(): Promise<ActionResult<CareerPlan>> {
  const session = await getStudentSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  const access = await getPlanAccess(session);
  if (access.plan !== 'premium') {
    return { ok: false, code: 'PREMIUM_REQUIRED', error: 'The Career Preparation Plan is a Premium feature.' };
  }
  const snapshot = await loadAccountWorkspace(session.supabase, { userId: session.userId, email: session.email, fullName: '' });
  if (snapshot.loadError) return { ok: false, error: snapshot.loadError };
  return { ok: true, data: buildCareerPlan(snapshot) };
}
