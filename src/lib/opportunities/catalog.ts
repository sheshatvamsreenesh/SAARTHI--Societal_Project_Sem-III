import { SAMPLE_OPPORTUNITIES } from '../../data/demoData';
import type { Opportunity } from '../../types/saarthi';
import { canonicalSkill } from '../skills/taxonomy';

/**
 * Role-specific assessment module for each opportunity.
 * Detection uses the job title first, then the category, so that e.g. a
 * "Backend Developer" gets the backend module, not the frontend one.
 */
const MODULE_RULES: { module: string; title: RegExp }[] = [
  { module: 'assess-ai-core', title: /machine learning|\bml\b|\bai\b|artificial intelligence|data scientist|deep learning|\bnlp\b|computer vision/i },
  { module: 'assess-data-core', title: /data analy|business intelligence|\bbi\b|power bi|analytics|\bmis\b|data engineer/i },
  { module: 'assess-uiux-core', title: /\bui\b|\bux\b|product design|user experience|visual design|interaction design/i },
  { module: 'assess-frontend-core', title: /front[\s-]?end|react|angular|\bvue\b|ui developer|web developer|web designer/i },
  { module: 'assess-backend-core', title: /back[\s-]?end|node|java\b|python developer|full[\s-]?stack|software (engineer|developer)|devops|\bapi\b|\.net|php|golang|programmer|developer/i },
  { module: 'assess-marketing-core', title: /marketing|\bseo\b|social media|content|brand|growth|digital/i },
  { module: 'assess-finance-core', title: /financ|account|audit|\btax|banking|investment|equity research|credit analyst|\bca\b/i },
  { module: 'assess-business-core', title: /business analyst|operations|business|management trainee|consult|project coordinator|\bhr\b|sales/i },
];

const CATEGORY_MODULE: Record<string, string> = {
  'Software Development': 'assess-backend-core',
  'Data Science and AI': 'assess-data-core',
  'UI/UX Design': 'assess-uiux-core',
  'Business and Management': 'assess-business-core',
  Marketing: 'assess-marketing-core',
  Finance: 'assess-finance-core',
};

const CATEGORY_RULES: { category: string; pattern: RegExp }[] = [
  { category: 'Data Science and AI', pattern: /data (analyst|scientist|engineer|analytics)|machine learning|\bml\b|\bai\b|business intelligence|power bi|\bnlp\b/i },
  { category: 'UI/UX Design', pattern: /\bui\b|\bux\b|product design|graphic design|visual design|figma/i },
  { category: 'Software Development', pattern: /developer|software|programmer|front[\s-]?end|back[\s-]?end|full[\s-]?stack|devops|\bqa\b|tester|web\b|react|node|java\b|python/i },
  { category: 'Marketing', pattern: /marketing|\bseo\b|social media|content writer|brand|digital/i },
  { category: 'Finance', pattern: /financ|account|audit|\btax|banking|investment|\bca\b|credit/i },
  { category: 'Engineering', pattern: /mechanical|civil|electrical|electronics|production|manufacturing|maintenance engineer|site engineer/i },
  { category: 'Research', pattern: /research/i },
  { category: 'Business and Management', pattern: /business|operations|analyst|management|\bhr\b|human resources|sales|consult|coordinator|executive/i },
];

export function detectCategory(title: string, description = ''): string {
  for (const rule of CATEGORY_RULES) if (rule.pattern.test(title)) return rule.category;
  for (const rule of CATEGORY_RULES) if (rule.pattern.test(description)) return rule.category;
  return 'Other Opportunities';
}

/** Skills covered by each question module (same lists as public.assessment_modules.skills). */
export const ASSESSMENT_MODULE_SKILLS: Record<string, { technical: boolean; skills: string[] }> = {
  'assess-frontend-core': { technical: true, skills: ['HTML & CSS', 'HTML5', 'CSS3', 'JavaScript', 'React', 'TypeScript', 'Git'] },
  'assess-backend-core': { technical: true, skills: ['Node.js', 'REST APIs', 'SQL', 'Data Structures', 'Git'] },
  'assess-data-core': { technical: true, skills: ['SQL', 'Python', 'Data Analysis', 'Excel', 'Statistics'] },
  'assess-ai-core': { technical: true, skills: ['Python', 'Machine Learning', 'Statistics', 'NLP Basics'] },
  'assess-uiux-core': { technical: false, skills: ['Figma', 'Wireframing', 'User Flows', 'Design Systems', 'WCAG Accessibility'] },
  'assess-business-core': { technical: false, skills: ['Business Analysis', 'Excel', 'Documentation', 'Communication', 'Process Mapping'] },
  'assess-marketing-core': { technical: false, skills: ['Digital Marketing', 'SEO Basics', 'Content Strategy', 'Analytics', 'A/B Testing'] },
  'assess-finance-core': { technical: false, skills: ['Financial Accounting', 'Ratio Analysis', 'Excel', 'Data Accuracy'] },
};

const TECHNICAL_TITLE = /develop(?:er|ment)|programmer|software|engineer|devops|data (?:analy|scien)|machine learning|\bml\b|\bai\b|front[\s-]?end|back[\s-]?end|full[\s-]?stack/i;
const NON_TECHNICAL_TITLE = /marketing|\bseo\b|social media|content|brand|business|sales|\bhr\b|human resources?|recruit|talent|financ|account|audit|\btax|banking|investment|operations|customer|consult|coordinator|design(?:er)?\b|\bui\b|\bux\b/i;
const HR_TITLE = /\bhr\b|human resources?|recruit|talent|sales|customer|coordinator/i;

/**
 * Module whose questions fit the role: first the role family (technical or
 * non-technical, never mixed), then the overlap with the job's required
 * skills, with the job title and category as tie-breakers.
 * Returns '' when no role-specific assessment fits (no misleading module is assigned).
 */
export function assessmentModuleFor(title: string, category: string, requiredSkills: string[] = []): string {
  const inFamily = (module: string, technical: boolean | null) => technical === null || ASSESSMENT_MODULE_SKILLS[module].technical === technical;
  const businessDeveloper = /business development|sales development/i.test(title);
  const categoryModule = CATEGORY_MODULE[category] ?? '';
  let technical: boolean | null = null;
  if (businessDeveloper) technical = false;
  else if (TECHNICAL_TITLE.test(title)) technical = true;
  else if (NON_TECHNICAL_TITLE.test(title)) technical = false;
  else if (categoryModule) technical = ASSESSMENT_MODULE_SKILLS[categoryModule].technical;

  const titleModule =
    MODULE_RULES.find((rule) => rule.title.test(title) && inFamily(rule.module, technical))?.module ??
    (technical === false && HR_TITLE.test(title) ? 'assess-business-core' : '');
  const wanted = new Set(requiredSkills.map((s) => canonicalSkill(s).toLowerCase()));

  let best = '';
  let bestScore = 0;
  for (const [module, info] of Object.entries(ASSESSMENT_MODULE_SKILLS)) {
    if (!inFamily(module, technical)) continue;
    const overlap = new Set(info.skills.map((s) => canonicalSkill(s).toLowerCase()).filter((s) => wanted.has(s))).size;
    const score = overlap + (module === titleModule ? 1.5 : 0) + (module === categoryModule ? 0.5 : 0);
    if (score > bestScore) {
      best = module;
      bestScore = score;
    }
  }
  return best;
}

export function findSampleOpportunity(id: string): Opportunity | undefined {
  return SAMPLE_OPPORTUNITIES.find((o) => o.id === id);
}

/** Opportunities posted by approved companies through the HR portal (company_opportunities). */
export function isCompanyOpportunityId(id: string): boolean {
  return /^co-[a-f0-9]{32}$/.test(id);
}

export function isJoobleId(id: string): boolean {
  return /^jooble-[A-Za-z0-9-]{1,60}$/.test(id);
}

/** Link to an opportunity's details page; Jooble links carry the search so the listing can be found again. */
export function opportunityPath(opportunity: Opportunity, base: '/opportunities' | '/dashboard/opportunities'): string {
  return withOpportunityContext(`${base}/${opportunity.id}/`, opportunity);
}

/** Adds the Jooble search context (?q=&l=) to any path that refers to an opportunity. */
export function withOpportunityContext(path: string, opportunity: Opportunity): string {
  if (opportunity.source !== 'jooble') return path;
  const params = new URLSearchParams();
  if (opportunity.searchKeywords) params.set('q', opportunity.searchKeywords);
  if (opportunity.searchLocation) params.set('l', opportunity.searchLocation);
  const query = params.toString();
  if (!query) return path;
  return `${path}${path.includes('?') ? '&' : '?'}${query}`;
}

/** Small JSON-safe copy of an opportunity for storing alongside saved items / applications. */
export function opportunitySnapshot(o: Opportunity): Opportunity {
  return {
    ...o,
    summary: o.summary.slice(0, 2000),
    responsibilities: o.responsibilities.slice(0, 12),
    mandatorySkills: o.mandatorySkills.slice(0, 20),
    preferredSkills: o.preferredSkills.slice(0, 20),
    eligibilityCriteria: o.eligibilityCriteria.slice(0, 12),
    applicationInstructions: o.applicationInstructions.slice(0, 8),
  };
}
