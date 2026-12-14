import { SAMPLE_LEARNING_RESOURCES } from '../../data/demoData';
import type {
  AccountWorkspaceSnapshot,
  AssessmentAttemptSummary,
  AssessmentModule,
  LearningResource,
  ResumeFileDetails,
  ResumeRecord,
  SkillVerificationEntry,
} from '../../types/saarthi';
import { OVERALL_LABELS } from '../eligibility/engine';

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
  const appliedModules = new Set(snapshot.applications.map((a) => a.assessmentModuleId).filter(Boolean));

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
      status: passed ? 'Completed' : last || appliedModules.has(m.id) ? 'Scheduled' : 'Available',
      scheduledLabel: last
        ? passed
          ? `Latest score ${Math.round(last.percentage ?? 0)}% · ${attemptsLabel}`
          : `Retest recommended · latest score ${Math.round(last.percentage ?? 0)}%`
        : appliedModules.has(m.id)
        ? 'Required for a tracked application'
        : 'Open for practice & verification',
      instructions: m.instructions,
      questions: [],
    };
  });
}

/** Per-skill verification from the latest attempt that covered each skill, plus resume-claimed skills not yet assessed. */
export function accountSkillReport(snapshot: AccountWorkspaceSnapshot): SkillVerificationEntry[] {
  const resume = snapshot.resumes[0];
  const claimed = new Set((resume?.parsed.skills ?? []).map((s) => s.skill.toLowerCase()));
  const entries = new Map<string, SkillVerificationEntry>();

  for (const attempt of submitted(snapshot.attempts)) {
    for (const [skill, result] of Object.entries(attempt.skillResults ?? {})) {
      const key = skill.toLowerCase();
      if (entries.has(key)) continue;
      const level: SkillVerificationEntry['demonstrationLevel'] =
        result.answered === 0 ? 'Not Assessed' : result.correct === result.total ? 'Demonstrated' : 'Needs Improvement';
      entries.set(key, {
        skill,
        claimedInResume: claimed.has(key),
        demonstrationLevel: level,
        observedAccuracyLabel: `${result.correct}/${result.total} correct · ${formatDateTime(attempt.submittedAt)}`,
        assessmentModule: attempt.moduleTitle,
        notes:
          level === 'Demonstrated'
            ? 'All questions for this skill were answered correctly in the latest attempt.'
            : level === 'Needs Improvement'
            ? 'Review the explanations and learning resources, then retake the assessment.'
            : 'Questions for this skill were not answered before submission.',
      });
    }
  }

  for (const skill of resume?.parsed.skills ?? []) {
    const key = skill.skill.toLowerCase();
    if (entries.has(key)) continue;
    entries.set(key, {
      skill: skill.skill,
      claimedInResume: true,
      demonstrationLevel: 'Not Assessed',
      observedAccuracyLabel: 'Listed in resume · not yet assessed',
      assessmentModule: 'Not yet assessed',
      notes: `Resume evidence: “${skill.evidence}”`,
    });
  }
  return Array.from(entries.values());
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
