'use server';

import { SAMPLE_LEARNING_RESOURCES } from '../../data/demoData';
import {
  applicationEligibilityStatus,
  analyseEligibility,
  carryOverClarifications,
  ELIGIBILITY_THRESHOLD_PERCENT,
  requiredSkillMatch,
  summarise,
  type RequiredSkillMatch,
} from '../../lib/eligibility/engine';
import { isCompanyOpportunityId, opportunitySnapshot } from '../../lib/opportunities/catalog';
import { isValidOpportunityId, resolveOpportunity } from '../../lib/opportunities/resolve';
import { FREE_LIMITS } from '../../lib/plans/config';
import { getPlanAccess } from '../../lib/plans/server';
import { buildCareerPlan, type CareerPlan } from '../../lib/recommendations/career-plan';
import { loadAccountWorkspace, mapEligibility } from '../../lib/workspace/account-data';
import { getAccountSession } from '../../lib/workspace/session';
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

type AccountSession = NonNullable<Awaited<ReturnType<typeof getAccountSession>>>;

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
  const session = await getAccountSession();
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
  const session = await getAccountSession();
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

/**
 * Eligibility recomputed now, on the server, from the student's latest stored
 * resume and the listing's own requirements. Stored results and anything sent
 * by the browser are ignored, so they cannot open an assessment or application.
 */
async function currentEligibility(session: AccountSession, opportunity: Opportunity) {
  const { data: resume } = await session.supabase
    .from('resumes')
    .select('id, extracted_text')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!resume) return null;
  const analysis = analyseEligibility(opportunity, resume.extracted_text ?? '', null, {});
  return { overall: analysis.overall, match: requiredSkillMatch(analysis.requirements) };
}

function eligibilityRefusal(match: RequiredSkillMatch | undefined): string | null {
  if (!match) return 'Upload your resume and check your eligibility for this role first.';
  if (match.eligible) return null;
  if (match.percent === null) return 'This listing does not state its required skills, so eligibility cannot be calculated for it.';
  return `Not Eligible: your resume shows ${match.matched.length} of ${match.total} required skills (${match.percent}%). At least ${ELIGIBILITY_THRESHOLD_PERCENT}% is needed. Missing: ${match.missing.join(', ')}.`;
}

/**
 * Creates an application, only when the student explicitly asks for it.
 * Company roles require at least 80% of the required skills; sample and Jooble
 * roles are a personal tracker entry that no recruiter can see.
 */
export async function submitApplication(input: { opportunityId: string; q?: string; l?: string }): Promise<ActionResult> {
  const session = await getAccountSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!isValidOpportunityId(input?.opportunityId)) return { ok: false, error: 'Unknown opportunity.' };
  const opportunity = await resolveOpportunity(input.opportunityId, contextOf(input), session.supabase);
  if (!opportunity) return { ok: false, error: 'This listing could not be found.' };

  const { data: existing } = await session.supabase
    .from('applications')
    .select('id')
    .eq('opportunity_id', opportunity.id)
    .maybeSingle();
  if (existing) return { ok: true, data: undefined };

  const eligibility = await currentEligibility(session, opportunity);
  if (isCompanyOpportunityId(opportunity.id)) {
    const refusal = eligibilityRefusal(eligibility?.match);
    if (refusal) return { ok: false, error: refusal };
  }

  // An assessment already completed for this role counts towards the new application.
  const { data: attempt } = await session.supabase
    .from('assessment_attempts')
    .select('id')
    .eq('opportunity_id', opportunity.id)
    .eq('status', 'submitted')
    .limit(1)
    .maybeSingle();
  const { error } = await session.supabase.from('applications').insert({
    user_id: session.userId,
    opportunity_id: opportunity.id,
    opportunity: opportunitySnapshot(opportunity),
    assessment_module_id: opportunity.assessmentModuleId || null,
    stage: attempt ? 'Skill Report Ready' : eligibility ? 'Resume Matched' : 'Opportunity Selected',
    assessment_status: attempt ? 'Completed' : 'Not Started',
    ...(eligibility ? { eligibility_status: applicationEligibilityStatus(eligibility.overall) } : {}),
  });
  if (error?.message?.includes('OPPORTUNITY_NOT_OPEN')) return { ok: false, error: 'This opportunity is no longer open for applications.' };
  return error && error.code !== '23505' ? { ok: false, error: GENERIC } : { ok: true, data: undefined };
}

/* ------------------------------ Eligibility ------------------------------- */

export async function runEligibilityCheck(input: {
  resumeId: string;
  opportunityId: string;
  q?: string;
  l?: string;
}): Promise<ActionResult<EligibilityResult>> {
  const session = await getAccountSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (!UUID.test(input?.resumeId ?? '') || !isValidOpportunityId(input?.opportunityId)) {
    return { ok: false, error: 'Choose a resume and an opportunity first.' };
  }

  const { data: resume } = await session.supabase
    .from('resumes')
    .select('id, extracted_text, parsed')
    .eq('id', input.resumeId)
    .maybeSingle();
  if (!resume) return { ok: false, error: 'Resume not found. Upload it again.' };

  const opportunity = await resolveOpportunity(input.opportunityId, contextOf(input), session.supabase);
  if (!opportunity) return { ok: false, error: 'This listing could not be found. Refresh the listings and try again.' };

  const { data: previous } = await session.supabase
    .from('eligibility_checks')
    .select('clarifications, requirements')
    .eq('resume_id', resume.id)
    .eq('opportunity_id', opportunity.id)
    .maybeSingle();
  const clarifications = (previous?.clarifications ?? {}) as Record<string, string>;
  const previousRequirements = (Array.isArray(previous?.requirements) ? previous.requirements : []) as RequirementCheck[];

  // Free plan: a limited number of NEW checks per 24 hours. Re-checking a listing
  // already checked is always allowed. Plan and trial are read from the database here.
  if (!previous) {
    const access = await getPlanAccess(session);
    if (access.plan !== 'premium') {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count } = await session.supabase
        .from('eligibility_checks')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', since);
      if ((count ?? 0) >= FREE_LIMITS.eligibilityChecksPerDay) {
        return {
          ok: false,
          code: 'PREMIUM_REQUIRED',
          error: `Free plan limit reached: ${FREE_LIMITS.eligibilityChecksPerDay} new eligibility checks in 24 hours. Results you already have stay available. Premium (or the 3-day free trial) removes this limit.`,
        };
      }
    }
  }

  // Student clarifications are never dropped: they move to renamed items or are kept as earlier notes.
  const first = analyseEligibility(opportunity, resume.extracted_text ?? '', resume.parsed as ParsedResume, {});
  const kept = carryOverClarifications(clarifications, previousRequirements, first.requirements);
  const analysis = { ...first, ...summarise(first.requirements, kept) };
  const snapshot = opportunitySnapshot(opportunity);

  const { data: saved, error } = await session.supabase
    .from('eligibility_checks')
    .upsert(
      {
        user_id: session.userId,
        resume_id: resume.id,
        opportunity_id: opportunity.id,
        opportunity: snapshot,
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
  if (error || !saved) return { ok: false, error: GENERIC };

  await updateApplicationEligibility(session, snapshot, analysis.overall);
  return { ok: true, data: mapEligibility(saved) };
}

/** Refreshes an application the student already submitted. Checking eligibility never creates one. */
async function updateApplicationEligibility(
  session: AccountSession,
  opportunity: ReturnType<typeof opportunitySnapshot>,
  overall: EligibilityResult['overall']
) {
  const eligibility_status = applicationEligibilityStatus(overall);
  const { data: existing } = await session.supabase
    .from('applications')
    .select('id, stage')
    .eq('opportunity_id', opportunity.id)
    .maybeSingle();
  if (existing) {
    const laterStages = ['Assessment Pending', 'Assessment Completed', 'Skill Report Ready'];
    await session.supabase
      .from('applications')
      .update({
        eligibility_status,
        stage: laterStages.includes(existing.stage) ? existing.stage : 'Resume Matched',
      })
      .eq('id', existing.id);
  }
}

export async function saveClarification(input: {
  checkId: string;
  requirementId: string;
  note: string;
}): Promise<ActionResult<EligibilityResult>> {
  const session = await getAccountSession();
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

  await updateApplicationEligibility(session, row.opportunity, summary.overall);
  return { ok: true, data: mapEligibility(saved) };
}

/* -------------------------------- Resumes --------------------------------- */

export async function deleteResume(resumeId: string): Promise<ActionResult> {
  const session = await getAccountSession();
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
  const session = await getAccountSession();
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
  const session = await getAccountSession();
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
};

function assessmentError(message: string | undefined): string {
  const key = Object.keys(ASSESSMENT_ERRORS).find((k) => message?.includes(k));
  return key ? ASSESSMENT_ERRORS[key] : 'The assessment service is unavailable. Please try again.';
}

export async function startAssessmentAttempt(input: {
  moduleId: string;
  opportunityId?: string | null;
}): Promise<ActionResult<LiveAssessmentSession>> {
  const session = await getAccountSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  if (typeof input?.moduleId !== 'string' || !/^assess-[a-z0-9-]{1,40}$/.test(input.moduleId)) {
    return { ok: false, error: 'This assessment is not available.' };
  }
  const opportunityId = input.opportunityId ? input.opportunityId : null;
  if (opportunityId) {
    // Assessment for a role: the role decides the questions, and the 80% rule is checked here.
    const opportunity = await resolveOpportunity(opportunityId, {}, session.supabase);
    if (!opportunity) return { ok: false, error: 'This listing could not be found. Check your eligibility for it again.' };
    if (!opportunity.assessmentModuleId || opportunity.assessmentModuleId !== input.moduleId) {
      return { ok: false, error: 'This assessment does not match the role. Open it again from the opportunity page.' };
    }
    const refusal = eligibilityRefusal((await currentEligibility(session, opportunity))?.match);
    if (refusal) return { ok: false, error: refusal };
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

export async function submitAssessmentAttempt(input: {
  attemptId: string;
  answers: Record<string, number>;
}): Promise<ActionResult<AssessmentResult>> {
  const session = await getAccountSession();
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
  const session = await getAccountSession();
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
  const session = await getAccountSession();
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
  const session = await getAccountSession();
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
  const session = await getAccountSession();
  if (!session) return { ok: false, error: NOT_SIGNED_IN };
  const access = await getPlanAccess(session);
  if (access.plan !== 'premium') {
    return { ok: false, code: 'PREMIUM_REQUIRED', error: 'The Career Preparation Plan is a Premium feature.' };
  }
  const snapshot = await loadAccountWorkspace(session.supabase, { userId: session.userId, email: session.email, fullName: '' });
  if (snapshot.loadError) return { ok: false, error: snapshot.loadError };
  return { ok: true, data: buildCareerPlan(snapshot) };
}
