import { SAMPLE_LEARNING_RESOURCES } from '../../data/demoData';
import type {
  AccountWorkspaceSnapshot,
  AssessmentAttemptSummary,
  AssessmentModule,
  EligibilityResult,
  LearningResource,
  ResumeFileDetails,
  ResumeRecord,
  SkillProficiency,
  SkillVerificationEntry,
} from '../../types/saarthi';
import { MIN_QUESTIONS_PER_SKILL, assessmentTagsFor, skillPerformance, type SkillLevel } from '../assessment/policy';
import { OVERALL_LABELS, isCurrentEligibility } from '../eligibility/engine';
import { assessmentReadiness } from '../eligibility/threshold';
import { skillEvidence } from '../skills/evidence';
import { alternativeSkills, canonicalSkill, definitionFor } from '../skills/taxonomy';

/** Pure helpers that turn a student's stored records into the existing view models. */

export const PASS_PERCENTAGE = 60;

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function resumeFileDetails(resume: ResumeRecord | undefined | null): ResumeFileDetails | null {
  if (!resume) return null;
  return {
    fileName: resume.fileName,
    fileSizeLabel: formatFileSize(resume.fileSize),
    fileType: resume.pageCount ? `PDF Document · ${resume.pageCount} page${resume.pageCount === 1 ? '' : 's'}` : 'PDF Document',
    uploadedAt: `Uploaded ${formatDateTime(resume.createdAt)}`,
    isSample: false,
  };
}

function submitted(attempts: AssessmentAttemptSummary[]) {
  return attempts
    .filter((a) => a.status === 'submitted' && a.submittedAt)
    .sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
}

export function latestAttemptByModule(attempts: AssessmentAttemptSummary[]): Map<string, AssessmentAttemptSummary> {
  const map = new Map<string, AssessmentAttemptSummary>();
  for (const attempt of submitted(attempts)) if (!map.has(attempt.moduleId)) map.set(attempt.moduleId, attempt);
  return map;
}

export function accountAssessments(snapshot: AccountWorkspaceSnapshot): AssessmentModule[] {
  const latest = latestAttemptByModule(snapshot.attempts);
  const counts = new Map<string, number>();
  for (const a of submitted(snapshot.attempts)) counts.set(a.moduleId, (counts.get(a.moduleId) ?? 0) + 1);
  const appliedModules = new Set(
    snapshot.applications.filter((a) => a.assessmentStatus !== 'Completed').map((a) => a.assessmentModuleId).filter(Boolean)
  );

  return snapshot.modules.map((m) => {
    const last = latest.get(m.id);
    const passed = last && (last.percentage ?? 0) >= PASS_PERCENTAGE;
    const attemptsLabel = `${counts.get(m.id) ?? 0} attempt${counts.get(m.id) === 1 ? '' : 's'}`;
    return {
      id: m.id,
      title: m.title,
      category: m.category,
      assessmentTypes: m.assessmentTypes,
      durationMinutes: m.durationMinutes,
      totalQuestions: m.questionsPerAttempt,
      status: passed ? 'Completed' : last ? 'Retest Recommended' : appliedModules.has(m.id) ? 'Required' : 'Available',
      scheduledLabel: last
        ? passed
          ? `Latest score ${Math.round(last.percentage ?? 0)}% · ${attemptsLabel}`
          : `Latest score ${Math.round(last.percentage ?? 0)}% · ${attemptsLabel}`
        : appliedModules.has(m.id)
        ? 'Not taken yet · needed for a role you are applying to'
        : 'Open for practice & verification',
      instructions: m.instructions,
      questions: [],
    };
  });
}

/** What to do next for a skill, from its assessment level and the catalogue. */
function recommendationFor(level: SkillLevel, skill: string, answered: number, correct: number, hasModule: string | null): string {
  const resource = resourceForSkill(skill);
  const study = resource ? `Study “${resource.title}” (${resource.provider})` : 'Revise the topic';
  switch (level) {
    case 'Demonstrated':
      return 'Keep it current: use the skill in a project and show the result in your resume.';
    case 'Needs Improvement':
      return `Review the explanations for the ${answered - correct} incorrect answer${answered - correct === 1 ? '' : 's'}. ${study}, then retake the assessment.`;
    case 'Limited Evidence':
      return `Answer at least ${MIN_QUESTIONS_PER_SKILL - answered} more question${MIN_QUESTIONS_PER_SKILL - answered === 1 ? '' : 's'} on this skill: ${MIN_QUESTIONS_PER_SKILL} are needed for a reliable result.`;
    default:
      return hasModule ? `Take “${hasModule}” to verify this skill.` : 'SAARTHI has no questions for this skill yet. Show it through a project or certificate in your resume.';
  }
}

/** Catalogue resources for a skill, most specific first. */
export function resourcesForSkill(skill: string, limit = 3): LearningResource[] {
  const parts = (alternativeSkills(skill) ?? [skill]).flatMap((s) => [canonicalSkill(s), s, ...(definitionFor(s).allOf ?? []), ...assessmentTagsFor(s)]);
  const names = new Set(parts.map((n) => n.toLowerCase()));
  const hits = (r: LearningResource) => r.targetSkills.filter((t) => names.has(t.toLowerCase()) || names.has(canonicalSkill(t).toLowerCase())).length;
  return SAMPLE_LEARNING_RESOURCES.filter((r) => hits(r) > 0)
    .sort((a, b) => hits(b) / b.targetSkills.length - hits(a) / a.targetSkills.length)
    .slice(0, limit);
}

export function resourceForSkill(skill: string): LearningResource | undefined {
  return resourcesForSkill(skill, 1)[0];
}

/**
 * One row per skill: assessment results (see skillPerformance) plus the skills in
 * the resume that have not been assessed. The dashboard, report page, Career
 * Preparation Plan and PDF all read this list.
 */
export function accountSkillReport(snapshot: AccountWorkspaceSnapshot): SkillVerificationEntry[] {
  const parsed = snapshot.resumes[0]?.parsed;
  const entries = new Map<string, SkillVerificationEntry>();
  const moduleFor = (skill: string) => {
    const tags = assessmentTagsFor(skill).map((t) => t.toLowerCase());
    return snapshot.modules.find((m) => m.skills.some((s) => tags.includes(s.toLowerCase())))?.title ?? null;
  };

  for (const p of skillPerformance(submitted(snapshot.attempts))) {
    const evidence = skillEvidence(p.skill, parsed);
    entries.set(p.skill.toLowerCase(), {
      skill: p.skill,
      claimedInResume: evidence.proficiency === 'claimed' || evidence.proficiency === 'demonstrated',
      resumeEvidence: evidence.proficiency,
      demonstrationLevel: p.level,
      questionsAttempted: p.answered,
      correctAnswers: p.correct,
      observedAccuracyLabel: `${p.correct}/${p.answered} correct · ${formatDateTime(p.assessedAt)}`,
      assessmentModule: p.moduleTitle,
      recommendation: recommendationFor(p.level, p.skill, p.answered, p.correct, moduleFor(p.skill)),
      notes:
        p.level === 'Demonstrated'
          ? `All ${p.answered} answered questions were correct.`
          : p.level === 'Needs Improvement'
          ? 'Review the explanations and learning resources, then retake the assessment.'
          : p.level === 'Limited Evidence'
          ? `Only ${p.answered} question${p.answered === 1 ? ' was' : 's were'} answered; at least ${MIN_QUESTIONS_PER_SKILL} are needed for a reliable result.`
          : 'Questions for this skill were not answered before submission.',
    });
  }

  const addUnassessed = (skill: string, evidence: string, proficiency: SkillProficiency) => {
    // "HTML & CSS" results already cover the resume's "HTML5" and "CSS3" rows.
    const covered = [skill, canonicalSkill(skill), ...(definitionFor(skill).name === skill ? assessmentTagsFor(skill).filter((t) => t.includes('&')) : [])];
    if (covered.some((n) => entries.has(n.toLowerCase()))) return;
    entries.set(skill.toLowerCase(), {
      skill,
      claimedInResume: proficiency !== 'learning',
      resumeEvidence: proficiency,
      demonstrationLevel: 'Not Assessed',
      questionsAttempted: 0,
      correctAnswers: 0,
      observedAccuracyLabel: proficiency === 'learning' ? 'Being learned · not yet assessed' : 'Listed in resume · not yet assessed',
      assessmentModule: 'Not yet assessed',
      recommendation: recommendationFor('Not Assessed', skill, 0, 0, moduleFor(skill)),
      notes: `Resume evidence: “${evidence}”`,
    });
  };
  for (const s of parsed?.skills ?? []) addUnassessed(s.skill, s.evidence, skillEvidence(s.skill, parsed).proficiency ?? 'claimed');
  for (const s of parsed?.learningSkills ?? []) addUnassessed(s.skill, s.evidence, 'learning');
  return Array.from(entries.values());
}

/** A stored result is current when it used the newest resume and the current matching rules. */
export function isEligibilityOutdated(check: Pick<EligibilityResult, 'resumeId' | 'requirements'>, latestResumeId: string | undefined): boolean {
  return !isCurrentEligibility(check.requirements) || Boolean(latestResumeId && check.resumeId !== latestResumeId);
}

/** The one result that counts per listing: the newest resume's, else the most recent. */
export function latestChecks(snapshot: AccountWorkspaceSnapshot): EligibilityResult[] {
  const latestResumeId = snapshot.resumes[0]?.id;
  const map = new Map<string, EligibilityResult>();
  const ordered = [...snapshot.eligibility].sort(
    (a, b) => Number(b.resumeId === latestResumeId) - Number(a.resumeId === latestResumeId) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')
  );
  for (const check of ordered) if (!map.has(check.opportunityId)) map.set(check.opportunityId, check);
  return Array.from(map.values());
}

export interface AssessmentAccess {
  allowed: boolean;
  /** 'not_eligible': below the threshold or a qualification is unmet. 'check_needed': no current result yet. */
  state: 'allowed' | 'not_eligible' | 'check_needed';
  message: string;
}

/** Whether the role's assessment is open, from the current eligibility result. The server repeats this check. */
export function assessmentAccess(snapshot: AccountWorkspaceSnapshot, opportunityId: string): AssessmentAccess {
  const latestResumeId = snapshot.resumes[0]?.id;
  if (!latestResumeId) return { allowed: false, state: 'check_needed', message: 'Upload your resume and check it against this role to open its assessment.' };
  const check = latestChecks(snapshot).find((c) => c.opportunityId === opportunityId);
  if (!check || isEligibilityOutdated(check, latestResumeId)) {
    return { allowed: false, state: 'check_needed', message: 'Check your latest resume against this role to open its assessment.' };
  }
  const readiness = assessmentReadiness(check.requirements);
  return { allowed: readiness.allowed, state: readiness.allowed ? 'allowed' : 'not_eligible', message: readiness.message };
}

export function accountResources(snapshot: AccountWorkspaceSnapshot): LearningResource[] {
  return SAMPLE_LEARNING_RESOURCES.map((r) => ({ ...r, status: snapshot.learning[r.id] ?? 'Not Started' }));
}

export function accountProfileCompletion(snapshot: AccountWorkspaceSnapshot): number {
  const p = snapshot.profile;
  const checks = [
    Boolean(p.fullName.trim()),
    Boolean(p.email.trim()),
    Boolean(p.phone.trim()),
    Boolean(p.city.trim()),
    Boolean(p.degree.trim()),
    Boolean(p.institution.trim()),
    p.skills.length >= 3,
    snapshot.resumes.length > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export interface ActivityItem {
  id: string;
  title: string;
  meta: string;
  target: string;
  at: string;
}

export function accountActivity(snapshot: AccountWorkspaceSnapshot): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const a of submitted(snapshot.attempts).slice(0, 5)) {
    items.push({
      id: `attempt-${a.id}`,
      title: `${a.moduleTitle}: ${a.score}/${a.total} (${Math.round(a.percentage ?? 0)}%)${a.autoSubmitted ? ' · auto-submitted' : ''}`,
      meta: `Assessment · ${formatDateTime(a.submittedAt)}`,
      target: '/dashboard/skill-report',
      at: a.submittedAt ?? '',
    });
  }
  for (const e of snapshot.eligibility.slice(0, 5)) {
    items.push({
      id: `elig-${e.id}`,
      title: `${e.opportunity?.title ?? 'Opportunity'} — ${OVERALL_LABELS[e.overall]}`,
      meta: `${e.opportunity?.company ?? ''} · ${e.metCount} met · ${e.missingCount} missing · ${e.unclearCount} unclear`,
      target: `/dashboard/resume?opp=${encodeURIComponent(e.opportunityId)}`,
      at: e.updatedAt ?? '',
    });
  }
  for (const r of snapshot.resumes.slice(0, 2)) {
    items.push({
      id: `resume-${r.id}`,
      title: `Resume uploaded: ${r.fileName}`,
      meta: `${r.parsed.skills.length} skills found · ${formatDateTime(r.createdAt)}`,
      target: '/dashboard/resume',
      at: r.createdAt,
    });
  }
  for (const s of snapshot.saved.slice(0, 3)) {
    items.push({
      id: `saved-${s.opportunityId}`,
      title: `Saved: ${s.opportunity?.title ?? 'Opportunity'}`,
      meta: `${s.opportunity?.company ?? ''} · ${formatDateTime(s.savedAt)}`,
      target: '/dashboard/opportunities',
      at: s.savedAt,
    });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
}
