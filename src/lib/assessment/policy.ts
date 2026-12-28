import type { AssessmentAttemptSummary, AssessmentSkillResult } from '../../types/saarthi';
import { canonicalSkill, findSkillDefinition } from '../skills/taxonomy';

/**
 * Assessment rules shown in the UI. The database enforces the same values
 * (assessment_match_threshold(), assessment_violation_limit()).
 */

/** Interruptions (leaving fullscreen, switching tab or window) after which an attempt is submitted automatically. */
export const VIOLATION_LIMIT = 3;

/** Fewest answered questions before a skill gets a confident level. */
export const MIN_QUESTIONS_PER_SKILL = 3;

export type SkillLevel = 'Demonstrated' | 'Needs Improvement' | 'Limited Evidence' | 'Not Assessed';

export function skillLevel(answered: number, correct: number): SkillLevel {
  if (answered <= 0) return 'Not Assessed';
  if (answered < MIN_QUESTIONS_PER_SKILL) return 'Limited Evidence';
  return correct >= answered ? 'Demonstrated' : 'Needs Improvement';
}

export interface SkillPerformance {
  skill: string;
  answered: number;
  correct: number;
  level: SkillLevel;
  /** Newest attempt that covered the skill. */
  assessedAt: string | null;
  moduleTitle: string;
  attempts: number;
}

type AttemptLike = Pick<AssessmentAttemptSummary, 'submittedAt'> & {
  moduleTitle: string | null;
  skillResults: Record<string, AssessmentSkillResult> | null;
};

/**
 * Results per skill, newest attempt first. A single attempt may ask only one or
 * two questions about a skill, so earlier attempts are added until there are
 * enough answers for a level; older attempts beyond that are ignored.
 * Student report, HR view and PDF all use this function.
 */
export function skillPerformance(attempts: AttemptLike[]): SkillPerformance[] {
  const ordered = [...attempts].filter((a) => a.submittedAt).sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
  const map = new Map<string, SkillPerformance>();
  for (const attempt of ordered) {
    for (const [tag, result] of Object.entries(attempt.skillResults ?? {})) {
      const key = tag.toLowerCase();
      const entry = map.get(key) ?? { skill: tag, answered: 0, correct: 0, level: 'Not Assessed' as SkillLevel, assessedAt: attempt.submittedAt, moduleTitle: attempt.moduleTitle ?? 'Assessment', attempts: 0 };
      if (entry.answered < MIN_QUESTIONS_PER_SKILL) {
        if (entry.answered === 0 && result.answered > 0) {
          entry.assessedAt = attempt.submittedAt;
          entry.moduleTitle = attempt.moduleTitle ?? 'Assessment';
        }
        entry.answered += result.answered;
        entry.correct += result.correct;
        if (result.answered > 0) entry.attempts += 1;
      }
      map.set(key, entry);
    }
  }
  return Array.from(map.values()).map((e) => ({ ...e, level: skillLevel(e.answered, e.correct) }));
}

/** Skill tags of the question bank (assessment_questions.skill_tag). */
export const QUESTION_TAGS = [
  'A/B Testing', 'Analytics', 'Business Analysis', 'CRM', 'Campaign Planning', 'Communication', 'Content Strategy', 'DBMS',
  'Data Accuracy', 'Data Analysis', 'Data Structures', 'Data Visualization', 'Deep Learning', 'Design Systems', 'Digital Marketing',
  'Documentation', 'Employee Management', 'Excel', 'Exploratory Data Analysis', 'Figma', 'Financial Accounting', 'Financial Modeling',
  'Git', 'HTML & CSS', 'Java', 'JavaScript', 'Lead Generation', 'Machine Learning', 'Market Research', 'Matplotlib', 'NLP Basics',
  'Negotiation', 'Node.js', 'NumPy', 'OOP', 'Pandas', 'Power BI', 'Probability', 'Process Mapping', 'Python', 'REST APIs',
  'Ratio Analysis', 'React', 'Recruitment', 'SEO Basics', 'SQL', 'Sales', 'Scikit-Learn', 'Statistics', 'TypeScript', 'User Flows',
  'WCAG Accessibility', 'Wireframing',
] as const;

const TAG_BY_NAME = new Map(QUESTION_TAGS.map((t) => [t.toLowerCase(), t as string]));

/** Skills whose questions sit under another tag because the tag covers the same knowledge. */
const TAG_FOR_SKILL: Record<string, string> = {
  HTML5: 'HTML & CSS', CSS3: 'HTML & CSS', 'Accessibility Basics': 'WCAG Accessibility', Algorithms: 'Data Structures',
  MySQL: 'SQL', PostgreSQL: 'SQL', SQLite: 'SQL', 'SQL Server': 'SQL', 'Oracle Database': 'SQL', GitHub: 'Git', 'Express.js': 'Node.js',
  PyTorch: 'Deep Learning', TensorFlow: 'Deep Learning', Seaborn: 'Data Visualization',
};

/** Question bank tags for a required skill; empty when the bank has no questions for it. */
export function assessmentTagsFor(skill: string): string[] {
  const def = findSkillDefinition(skill);
  const names = def?.allOf ?? [def?.name ?? canonicalSkill(skill)];
  const direct = def ? TAG_BY_NAME.get(def.name.toLowerCase()) : undefined;
  if (direct) return [direct];
  return Array.from(new Set(names.map((n) => TAG_BY_NAME.get(n.toLowerCase()) ?? TAG_FOR_SKILL[n]).filter((t): t is string => Boolean(t))));
}

/** "4 min 12 s" */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || seconds < 0) return '—';
  const s = Math.round(seconds);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
}

/** Under 10 seconds per question on average: shown as a neutral note, never as an accusation. */
export function isUnusuallyShort(seconds: number | null | undefined, questions: number | null | undefined): boolean {
  return typeof seconds === 'number' && typeof questions === 'number' && questions > 0 && seconds / questions < 10;
}
