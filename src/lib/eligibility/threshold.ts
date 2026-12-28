import type { RequirementCheck } from '../../types/saarthi';

/** Share of mandatory skills (Met) needed before the assessment opens. Enforced by assessment_gate() in the database. */
export const SKILL_MATCH_THRESHOLD = 80;

export interface AssessmentReadiness {
  allowed: boolean;
  /** Mandatory skills found in the resume. null when the listing states no mandatory skill. */
  percentage: number | null;
  metSkills: number;
  totalSkills: number;
  /** Mandatory education, experience or certifications that are clearly not met. Never offset by the skill match. */
  unmetQualifications: string[];
  message: string;
}

export function assessmentReadiness(requirements: RequirementCheck[]): AssessmentReadiness {
  const skills = requirements.filter((r) => (r.category ?? 'skill') === 'skill' && (r.level ?? r.kind) === 'mandatory');
  const metSkills = skills.filter((r) => r.status === 'Met').length;
  const percentage = skills.length ? Math.floor((metSkills / skills.length) * 100) : null;
  const unmetQualifications = requirements
    .filter((r) => r.blocking && r.status === 'Missing' && ['education', 'experience', 'certification'].includes(r.category ?? ''))
    .map((r) => r.requirement);
  const enough = percentage === null || percentage >= SKILL_MATCH_THRESHOLD;
  const allowed = enough && unmetQualifications.length === 0;
  const message = allowed
    ? percentage === null
      ? 'This listing states no mandatory skills, so the assessment is open.'
      : `Skill match ${percentage}% (${metSkills} of ${skills.length} mandatory skills). You can take the assessment.`
    : !enough
    ? `Not Eligible for the assessment: your resume shows ${metSkills} of ${skills.length} mandatory skills (${percentage}%). At least ${SKILL_MATCH_THRESHOLD}% is needed.`
    : `Not Eligible for the assessment: a mandatory qualification is not met (${unmetQualifications.join('; ')}). A high skill match does not replace it.`;
  return { allowed, percentage, metSkills, totalSkills: skills.length, unmetQualifications, message };
}
