import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { planAccessFromProfile } from '../plans/access';
import { isDemoListing } from '../opportunities/catalog';
import { currentParse } from '../resume/parse';
import type {
  AccountApplication,
  ApplicationSubmission,
  ApplicationUpdate,
  AccountModuleSummary,
  AccountWorkspaceSnapshot,
  AssessmentAttemptSummary,
  AssessmentSkillResult,
  EligibilityOverall,
  EligibilityResult,
  LearningResource,
  Opportunity,
  ParsedResume,
  QuestionType,
  RequirementCheck,
  ResumeRecord,
  SavedOpportunity,
  StudentApplication,
  StudentProfile,
  SubscriptionPlan,
} from '../../types/saarthi';

type Row = Record<string, unknown>;

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const num = (v: unknown): number | null => (typeof v === 'number' ? v : typeof v === 'string' && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : null);

export function mapProfile(row: Row | null, fallbackEmail: string, fallbackName: string): StudentProfile {
  return {
    fullName: str(row?.full_name) || fallbackName,
    email: str(row?.email) || fallbackEmail,
    phone: str(row?.phone),
    city: str(row?.city),
    state: str(row?.state),
    degree: str(row?.degree),
    branch: str(row?.branch),
    institution: str(row?.institution),
    graduationYear: str(row?.graduation_year),
    cgpa: str(row?.cgpa),
    careerGoal: str(row?.career_goal),
    skills: Array.isArray(row?.skills) ? (row!.skills as unknown[]).filter((s): s is string => typeof s === 'string') : [],
    linkedinUrl: str(row?.linkedin_url),
    githubUrl: str(row?.github_url),
    avatarUrl: '',
  };
}

const EMPTY_PARSED: ParsedResume = {
  candidateName: '',
  email: '',
  phone: '',
  location: '',
  education: [],
  skills: [],
  experience: [],
  projects: [],
  textQuality: 'low',
  characterCount: 0,
};

export function mapResume(row: Row): ResumeRecord {
  const stored = (row.parsed && typeof row.parsed === 'object' ? row.parsed : {}) as Partial<ParsedResume>;
  // Resumes parsed by an older parser are re-parsed from their stored text (nothing is written back).
  const parsed = currentParse(stored, typeof row.extracted_text === 'string' ? row.extracted_text : null) ?? stored;
  return {
    id: str(row.id),
    fileName: str(row.file_name),
    fileSize: num(row.file_size) ?? 0,
    pageCount: num(row.page_count),
    createdAt: str(row.created_at),
    parsed: { ...EMPTY_PARSED, ...parsed },
  };
}

export function mapEligibility(row: Row): EligibilityResult {
  return {
    id: str(row.id),
    opportunityId: str(row.opportunity_id),
    opportunity: row.opportunity as Opportunity,
    resumeId: str(row.resume_id),
    requirements: (Array.isArray(row.requirements) ? row.requirements : []) as RequirementCheck[],
    overall: str(row.overall_status, 'needs_clarification') as EligibilityOverall,
    metCount: num(row.met_count) ?? 0,
    missingCount: num(row.missing_count) ?? 0,
    unclearCount: num(row.unclear_count) ?? 0,
    clarifications: (row.clarifications && typeof row.clarifications === 'object' ? row.clarifications : {}) as Record<string, string>,
    updatedAt: str(row.updated_at),
  };
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

function mapSubmission(value: unknown): ApplicationSubmission | null {
  if (!value || typeof value !== 'object') return null;
  const s = value as { legacy?: unknown; resume?: Row | null; eligibility?: Row | null; assessments?: Row[] };
  const attempt = Array.isArray(s.assessments) ? s.assessments[0] : undefined;
  return {
    legacy: s.legacy === true,
    resumeFileName: s.resume ? str(s.resume.fileName) || null : null,
    resumeUploadedAt: s.resume ? str(s.resume.uploadedAt) || null : null,
    overall: s.eligibility ? (str(s.eligibility.overall) as EligibilityOverall) || null : null,
    checkedAt: s.eligibility ? str(s.eligibility.checkedAt) || null : null,
    assessment: attempt
      ? { score: num(attempt.score) ?? 0, total: num(attempt.total) ?? 0, percentage: num(attempt.percentage) ?? 0, submittedAt: str(attempt.submittedAt) || null }
      : null,
  };
}

/** Rows of my_application_updates(), keyed by application id. */
export function mapApplicationUpdates(data: unknown): Map<string, ApplicationUpdate> {
  const map = new Map<string, ApplicationUpdate>();
  for (const row of (Array.isArray(data) ? data : []) as Row[]) {
    map.set(str(row.applicationId), {
      status: str(row.status, 'Applied'),
      updatedAt: str(row.updatedAt) || null,
      interviewAt: str(row.interviewAt) || null,
      interviewLink: str(row.interviewLink),
      interviewVenue: str(row.interviewVenue),
    });
  }
  return map;
}

export function mapApplication(row: Row, updates?: Map<string, ApplicationUpdate>): AccountApplication {
  const opportunity = (row.opportunity ?? {}) as Opportunity;
  return {
    id: str(row.id),
    opportunityId: str(row.opportunity_id),
    roleTitle: str(opportunity.title, 'Opportunity'),
    company: str(opportunity.company),
    location: str(opportunity.location),
    workMode: (opportunity.workMode ?? 'Not Specified') as StudentApplication['workMode'],
    appliedDate: formatDate(str(row.submitted_at) || str(row.created_at)),
    currentStage: str(row.stage, 'Opportunity Selected') as StudentApplication['currentStage'],
    eligibilityStatus: str(row.eligibility_status, 'Pending Resume') as StudentApplication['eligibilityStatus'],
    assessmentStatus: str(row.assessment_status, 'Not Started') as StudentApplication['assessmentStatus'],
    assessmentModuleId: typeof row.assessment_module_id === 'string' ? row.assessment_module_id : null,
    moduleId: typeof row.assessment_module_id === 'string' ? row.assessment_module_id : null,
    source: opportunity.source,
    isDemo: opportunity.id ? isDemoListing(opportunity) : false,
    submittedAt: str(row.submitted_at) || null,
    submission: mapSubmission(row.submission),
    recruitment: updates?.get(str(row.id)) ?? null,
    opportunity,
  };
}

export function mapModule(row: Row): AccountModuleSummary {
  return {
    id: str(row.id),
    title: str(row.title),
    category: str(row.category),
    description: str(row.description),
    durationMinutes: num(row.duration_minutes) ?? 10,
    questionsPerAttempt: num(row.questions_per_attempt) ?? 5,
    assessmentTypes: (Array.isArray(row.assessment_types) ? row.assessment_types : []) as QuestionType[],
    instructions: (Array.isArray(row.instructions) ? row.instructions : []) as string[],
    skills: (Array.isArray(row.skills) ? row.skills : []) as string[],
  };
}

export function mapAttempt(row: Row, moduleTitles: Map<string, string>): AssessmentAttemptSummary {
  const moduleId = str(row.module_id);
  return {
    id: str(row.id),
    moduleId,
    moduleTitle: moduleTitles.get(moduleId) ?? moduleId,
    opportunityId: typeof row.opportunity_id === 'string' ? row.opportunity_id : null,
    status: str(row.status, 'in_progress') as AssessmentAttemptSummary['status'],
    score: num(row.score),
    total: num(row.total),
    percentage: num(row.percentage),
    skillResults: (row.skill_results ?? null) as Record<string, AssessmentSkillResult> | null,
    autoSubmitted: row.auto_submitted === true,
    startedAt: str(row.started_at),
    submittedAt: typeof row.submitted_at === 'string' ? row.submitted_at : null,
  };
}

/**
 * Loads a signed-in student's workspace. Every query runs with the student's
 * own session, so Row Level Security limits results to their rows.
 */
export async function loadAccountWorkspace(
  supabase: SupabaseClient,
  viewer: { userId: string; email: string; fullName: string }
): Promise<AccountWorkspaceSnapshot> {
  const [profileRes, resumesRes, eligibilityRes, applicationsRes, savedRes, modulesRes, attemptsRes, learningRes, updatesRes] =
    await Promise.all([
      supabase.from('profiles').select('*').eq('id', viewer.userId).maybeSingle(),
      supabase
        .from('resumes')
        .select('id, file_name, file_size, page_count, parsed, extracted_text, created_at')
        .order('created_at', { ascending: false })
        .limit(10),
      supabase.from('eligibility_checks').select('*').order('updated_at', { ascending: false }).limit(50),
      supabase.from('applications').select('*').order('updated_at', { ascending: false }).limit(50),
      supabase.from('saved_opportunities').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('assessment_modules').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('assessment_attempts')
        .select('id, module_id, opportunity_id, status, score, total, percentage, skill_results, auto_submitted, started_at, submitted_at')
        .order('started_at', { ascending: false })
        .limit(100),
      supabase.from('learning_progress').select('resource_id, status'),
      // Recruitment status and interview details. Missing before the migration is applied: shown as no update.
      supabase.rpc('my_application_updates'),
    ]);

  const errors = [profileRes, resumesRes, eligibilityRes, applicationsRes, savedRes, modulesRes, attemptsRes, learningRes]
    .map((r) => r.error)
    .filter(Boolean);

  const updates = mapApplicationUpdates(updatesRes.data);
  const modules = ((modulesRes.data ?? []) as Row[]).map(mapModule);
  const titles = new Map(modules.map((m) => [m.id, m.title]));
  const profileRow = (profileRes.data ?? null) as Row | null;
  // Effective plan, including an unexpired trial; an ended trial reads as Free.
  const planAccess = planAccessFromProfile(profileRow);
  const plan: SubscriptionPlan = planAccess.plan;

  const learning: Record<string, LearningResource['status']> = {};
  for (const row of (learningRes.data ?? []) as Row[]) {
    learning[str(row.resource_id)] = str(row.status, 'Not Started') as LearningResource['status'];
  }

  return {
    userId: viewer.userId,
    plan,
    planAccess,
    profile: mapProfile(profileRow, viewer.email, viewer.fullName),
    resumes: ((resumesRes.data ?? []) as Row[]).map(mapResume),
    eligibility: ((eligibilityRes.data ?? []) as Row[]).map(mapEligibility),
    applications: ((applicationsRes.data ?? []) as Row[]).map((row) => mapApplication(row, updates)),
    saved: ((savedRes.data ?? []) as Row[]).map(
      (row): SavedOpportunity => ({
        opportunityId: str(row.opportunity_id),
        opportunity: row.opportunity as Opportunity,
        savedAt: str(row.created_at),
      })
    ),
    modules,
    attempts: ((attemptsRes.data ?? []) as Row[]).map((row) => mapAttempt(row, titles)),
    learning,
    loadError: errors.length
      ? 'Some of your saved data could not be loaded. Check the database setup (migrations) and try again.'
      : null,
  };
}
