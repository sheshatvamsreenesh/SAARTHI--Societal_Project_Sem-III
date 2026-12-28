import type { SkillProficiency } from '../../types/saarthi';
import type { SkillLevel } from '../assessment/policy';

/** Order and wording shared by the report page and the PDF. */
export const SKILL_LEVELS: SkillLevel[] = ['Demonstrated', 'Needs Improvement', 'Limited Evidence', 'Not Assessed'];

export const PROFICIENCY_LABELS: Record<SkillProficiency, string> = {
  demonstrated: 'Demonstrated',
  claimed: 'Claimed',
  learning: 'Learning / In Progress',
};

export const RESUME_EVIDENCE_LABELS: Record<SkillProficiency | 'none', string> = {
  demonstrated: 'Demonstrated in a project, work experience or certificate',
  claimed: 'Claimed in the skills section',
  learning: 'Learning / In Progress',
  none: 'Not found in resume',
};
