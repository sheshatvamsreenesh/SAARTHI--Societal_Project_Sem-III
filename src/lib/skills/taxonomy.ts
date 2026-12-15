/**
 * Skill taxonomy and normalisation shared by resume parsing, job listing
 * analysis and eligibility matching.
 *
 * How to maintain it:
 * - `aliases` lists wording that means exactly the same skill (JS → JavaScript,
 *   ReactJS → React, HTML → HTML5). Only add true equivalents here.
 * - Distinct technologies get their own entry and are never aliases of each
 *   other (Java ≠ JavaScript, React ≠ Angular, SQL ≠ MongoDB, Python ≠ Django,
 *   HTML ≠ React, Git ≠ GitHub).
 * - `impliedBy` lists distinct skills whose evidence suggests, but does not
 *   prove, this skill (Django suggests Python). It can only produce "Unclear".
 * - `related` lists adjacent skills that are mentioned as a hint only. They
 *   never count as evidence.
 * - `allOf` defines a combined requirement (e.g. "HTML & CSS") that is met
 *   only when every listed skill has evidence.
 *
 * All patterns are boundary-safe: "Java" never matches inside "JavaScript",
 * "C" only matches as a separate list item or "C programming", and so on.
 */

export type SkillCategory =
  | 'languages'
  | 'frontend'
  | 'backend'
  | 'frameworks'
  | 'databases'
  | 'tools'
  | 'concepts'
  | 'cloud'
  | 'data'
  | 'design'
  | 'business'
  | 'marketing'
  | 'finance'
  | 'soft';

export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  languages: 'Programming languages',
  frontend: 'Frontend',
  backend: 'Backend',
  frameworks: 'Frameworks & libraries',
  databases: 'Databases',
  tools: 'Developer tools',
  concepts: 'Core CS concepts',
  cloud: 'Cloud & DevOps',
  data: 'Data & AI',
  design: 'Design',
  business: 'Business',
  marketing: 'Marketing',
  finance: 'Finance',
  soft: 'Professional skills',
};

export interface SkillDefinition {
  name: string;
  category: SkillCategory;
  aliases: RegExp[];
  allOf?: string[];
  impliedBy?: string[];
  related?: string[];
}

/** Case-insensitive, boundary-safe pattern. A preceding "." is not a boundary, so "Node.js" never yields "JS". */
const w = (source: string) => new RegExp(`(?<![A-Za-z0-9.+#])(?:${source})(?![A-Za-z0-9+#])`, 'i');
/** Case-sensitive variant for words that are also ordinary English ("React", "Node", "Express"). */
const cs = (source: string) => new RegExp(`(?<![A-Za-z0-9.+#])(?:${source})(?![A-Za-z0-9+#])`);

export const SKILL_TAXONOMY: SkillDefinition[] = [
  /* ------------------------------ Languages ------------------------------ */
  { name: 'Python', category: 'languages', aliases: [w('python\\s*3?')], impliedBy: ['Django', 'Flask', 'FastAPI', 'Pandas', 'NumPy'] },
  { name: 'JavaScript', category: 'languages', aliases: [w('javascript'), w('java\\s+script'), w('js'), w('ecmascript'), w('es6')], impliedBy: ['React', 'Node.js', 'Angular', 'Vue.js', 'TypeScript', 'Express.js', 'Next.js'], related: ['TypeScript'] },
  { name: 'TypeScript', category: 'languages', aliases: [w('typescript'), cs('TS')], related: ['JavaScript'] },
  { name: 'Java', category: 'languages', aliases: [w('java(?!\\s*script)'), w('core\\s+java')], impliedBy: ['Spring Boot'], related: ['JavaScript'] },
  {
    name: 'C',
    category: 'languages',
    // Only as its own list item ("Python, C, Java") or "C programming / C language".
    aliases: [/(?:^|(?<=[,|;/(•]\s*)|(?<=\band\s))C(?![A-Za-z0-9+#.])(?=\s*(?:$|[,|;/)]|and\b|\())/, w('c\\s+(?:programming|language)')],
    related: ['C++'],
  },
  { name: 'C++', category: 'languages', aliases: [/(?<![A-Za-z0-9])c\+\+(?![A-Za-z0-9+])/i, w('cpp')], related: ['C'] },
  { name: 'C#', category: 'languages', aliases: [/(?<![A-Za-z0-9])c#(?![A-Za-z0-9#])/i, w('c\\s+sharp')] },
  { name: 'Kotlin', category: 'languages', aliases: [w('kotlin')] },
  { name: 'PHP', category: 'languages', aliases: [w('php')] },
  { name: 'Go', category: 'languages', aliases: [w('golang'), cs('Go(?=\\s*(?:,|$|\\|))')] },

  /* ------------------------------- Frontend ------------------------------ */
  { name: 'HTML5', category: 'frontend', aliases: [w('html\\s*5?')] },
  { name: 'CSS3', category: 'frontend', aliases: [/(?<![A-Za-z0-9.+#])(?<!tailwind\s?)css\s*3?(?![A-Za-z0-9])/i], related: ['Tailwind CSS'] },
  { name: 'HTML & CSS', category: 'frontend', aliases: [], allOf: ['HTML5', 'CSS3'] },
  { name: 'React', category: 'frontend', aliases: [cs('React(?!\\s*Native)'), w('react\\.?js'), w('reactjs')], related: ['Angular', 'Vue.js', 'Next.js'] },
  { name: 'React Native', category: 'frontend', aliases: [w('react\\s*native')], related: ['React'] },
  { name: 'Angular', category: 'frontend', aliases: [w('angular(?:\\.?js)?')], related: ['React'] },
  { name: 'Vue.js', category: 'frontend', aliases: [w('vue(?:\\.?js)?')], related: ['React'] },
  { name: 'Next.js', category: 'frameworks', aliases: [w('next\\.?js')], related: ['React'] },
  { name: 'Redux', category: 'frameworks', aliases: [w('redux')] },
  { name: 'Tailwind CSS', category: 'frontend', aliases: [w('tailwind(?:\\s*css)?')], related: ['CSS3'] },
  { name: 'Bootstrap', category: 'frontend', aliases: [w('bootstrap')] },
  { name: 'jQuery', category: 'frameworks', aliases: [w('jquery')] },
  { name: 'Responsive Web Design', category: 'frontend', aliases: [w('responsive\\s+(?:web\\s+)?design'), w('responsive\\s+(?:ui|layouts?|websites?|web\\s+pages?)'), w('mobile[-\\s]first\\s+design')] },
  { name: 'Accessibility Basics', category: 'frontend', aliases: [w('accessibility'), w('a11y'), w('wcag'), w('aria')] },
  { name: 'WCAG Accessibility', category: 'design', aliases: [w('wcag'), w('accessibility'), w('a11y')] },

  /* ------------------------------- Backend ------------------------------- */
  { name: 'Node.js', category: 'backend', aliases: [w('node\\.?js'), w('nodejs'), cs('Node(?!\\.)')], related: ['Express.js'] },
  { name: 'Express.js', category: 'backend', aliases: [w('express\\.?js'), w('expressjs'), cs('Express(?=\\s*(?:,|$|\\||\\)))')], related: ['Node.js'] },
  { name: 'REST APIs', category: 'backend', aliases: [w('rest(?:ful)?\\s*apis?'), w('restful\\s+(?:web\\s+)?services?'), w('rest\\s+(?:services?|endpoints?)')] },
  { name: 'GraphQL', category: 'backend', aliases: [w('graphql')] },
  { name: 'Django', category: 'frameworks', aliases: [w('django')], related: ['Python'] },
  { name: 'Flask', category: 'frameworks', aliases: [w('flask')], related: ['Python'] },
  { name: 'FastAPI', category: 'frameworks', aliases: [w('fastapi')], related: ['Python'] },
  { name: 'Spring Boot', category: 'frameworks', aliases: [w('spring\\s*boot'), w('spring\\s+framework')], related: ['Java'] },

  /* ------------------------------ Databases ------------------------------ */
  { name: 'SQL', category: 'databases', aliases: [w('sql(?!\\s+server)'), w('structured\\s+query\\s+language'), w('pl/sql'), w('t-sql')], impliedBy: ['MySQL', 'PostgreSQL', 'SQLite', 'Oracle Database', 'SQL Server'], related: ['MongoDB'] },
  { name: 'MySQL', category: 'databases', aliases: [w('mysql')], related: ['SQL'] },
  { name: 'PostgreSQL', category: 'databases', aliases: [w('postgres(?:ql)?')], related: ['SQL'] },
  { name: 'SQLite', category: 'databases', aliases: [w('sqlite')] },
  { name: 'SQL Server', category: 'databases', aliases: [w('sql\\s+server'), w('mssql')] },
  { name: 'Oracle Database', category: 'databases', aliases: [w('oracle(?:\\s+(?:db|database))?')] },
  { name: 'MongoDB', category: 'databases', aliases: [w('mongo\\s*db'), w('mongoose')], related: ['SQL'] },
  { name: 'Firebase', category: 'databases', aliases: [w('firebase'), w('firestore')] },
  { name: 'Redis', category: 'databases', aliases: [w('redis')] },

  /* ------------------------------ Dev tools ------------------------------ */
  { name: 'Git', category: 'tools', aliases: [w('git')], impliedBy: ['GitHub', 'GitLab', 'Bitbucket'], related: ['GitHub'] },
  { name: 'GitHub', category: 'tools', aliases: [w('github')], related: ['Git'] },
  { name: 'GitLab', category: 'tools', aliases: [w('gitlab')] },
  { name: 'Bitbucket', category: 'tools', aliases: [w('bitbucket')] },
  { name: 'VS Code', category: 'tools', aliases: [w('vs\\s*code'), w('visual\\s+studio\\s+code')] },
  { name: 'Postman', category: 'tools', aliases: [w('postman')] },
  { name: 'Jira', category: 'tools', aliases: [w('jira')] },
  { name: 'Linux', category: 'tools', aliases: [w('linux'), w('ubuntu')] },
  { name: 'Docker', category: 'cloud', aliases: [w('docker')] },
  { name: 'Kubernetes', category: 'cloud', aliases: [w('kubernetes'), w('k8s')] },
  { name: 'AWS', category: 'cloud', aliases: [w('aws'), w('amazon\\s+web\\s+services')] },
  { name: 'Azure', category: 'cloud', aliases: [w('azure'), w('microsoft\\s+azure')] },
  { name: 'Google Cloud', category: 'cloud', aliases: [w('gcp'), w('google\\s+cloud(?:\\s+platform)?')] },
  { name: 'Testing', category: 'tools', aliases: [w('unit\\s+test(?:ing|s)?'), w('jest'), w('pytest'), w('selenium')] },

  /* --------------------------- Core CS concepts -------------------------- */
  { name: 'Data Structures', category: 'concepts', aliases: [w('data\\s+structures?(?:\\s*(?:and|&)\\s*algorithms?)?'), w('dsa')] },
  { name: 'Algorithms', category: 'concepts', aliases: [w('algorithms?'), w('competitive\\s+programming')] },
  { name: 'OOP', category: 'concepts', aliases: [w('oops?'), w('object[-\\s]oriented\\s+(?:programming|design|concepts)')] },
  { name: 'DBMS', category: 'concepts', aliases: [w('dbms'), w('database\\s+management(?:\\s+systems?)?')] },
  { name: 'Operating Systems', category: 'concepts', aliases: [w('operating\\s+systems?')] },
  { name: 'Computer Networks', category: 'concepts', aliases: [w('computer\\s+networks?(?:ing)?')] },

  /* -------------------------------- Data & AI ---------------------------- */
  { name: 'Data Analysis', category: 'data', aliases: [w('data\\s+analy(?:sis|tics|zing|sed|zed)'), w('exploratory\\s+data\\s+analysis'), w('eda')], related: ['Excel', 'SQL', 'Python'] },
  { name: 'Excel', category: 'data', aliases: [w('(?:ms\\s+|microsoft\\s+|advanced\\s+)?excel'), w('vlookup'), w('pivot\\s*tables?'), w('spreadsheets?')] },
  { name: 'Power BI', category: 'data', aliases: [w('power\\s*bi')], related: ['Tableau'] },
  { name: 'Tableau', category: 'data', aliases: [w('tableau')], related: ['Power BI'] },
  { name: 'Statistics', category: 'data', aliases: [w('statistic(?:s|al\\s+analysis)'), w('hypothesis\\s+testing'), w('probability')] },
  { name: 'Pandas', category: 'data', aliases: [w('pandas')], related: ['Python'] },
  { name: 'NumPy', category: 'data', aliases: [w('numpy')], related: ['Python'] },
  { name: 'Machine Learning', category: 'data', aliases: [w('machine\\s+learning'), cs('ML')], impliedBy: ['Scikit-Learn', 'PyTorch', 'TensorFlow', 'Deep Learning'] },
  { name: 'Deep Learning', category: 'data', aliases: [w('deep\\s+learning'), w('neural\\s+networks?')] },
  { name: 'NLP Basics', category: 'data', aliases: [w('nlp'), w('natural\\s+language\\s+processing')], related: ['Machine Learning'] },
  { name: 'PyTorch', category: 'data', aliases: [w('pytorch')] },
  { name: 'TensorFlow', category: 'data', aliases: [w('tensorflow'), w('keras')] },
  { name: 'Scikit-Learn', category: 'data', aliases: [w('scikit[-\\s]?learn'), w('sklearn')] },
  { name: 'Technical Writing', category: 'soft', aliases: [w('technical\\s+writing'), w('research\\s+papers?')] },

  /* -------------------------------- Design ------------------------------- */
  { name: 'Figma', category: 'design', aliases: [w('figma')] },
  { name: 'Wireframing', category: 'design', aliases: [w('wire\\s*fram(?:e|es|ing)'), w('low[-\\s]fidelity')] },
  { name: 'User Flows', category: 'design', aliases: [w('user\\s+flows?'), w('user\\s+journeys?'), w('journey\\s+maps?'), w('task\\s+flows?')] },
  { name: 'Design Systems', category: 'design', aliases: [w('design\\s+systems?'), w('component\\s+librar(?:y|ies)'), w('style\\s+guides?'), w('ui\\s+kits?')] },
  { name: 'Prototyping', category: 'design', aliases: [w('prototyp(?:e|es|ing)'), w('high[-\\s]fidelity')] },
  { name: 'UX Research', category: 'design', aliases: [w('ux\\s+research'), w('usability\\s+test(?:ing|s)?'), w('user\\s+research'), w('user\\s+interviews?')] },

  /* ------------------------------- Business ------------------------------ */
  { name: 'Business Analysis', category: 'business', aliases: [w('business\\s+analy(?:sis|st)'), w('requirements?\\s+gathering'), w('gap\\s+analysis')] },
  { name: 'Documentation', category: 'business', aliases: [w('documentation'), w('report\\s+writing')] },
  { name: 'Communication', category: 'soft', aliases: [w('communication(?:\\s+skills)?'), w('presentation\\s+skills'), w('public\\s+speaking')] },
  { name: 'Process Mapping', category: 'business', aliases: [w('process\\s+mapping'), w('process\\s+maps?'), w('flowcharts?'), w('bpmn')] },
  { name: 'Agile Basics', category: 'business', aliases: [w('agile'), w('scrum'), w('kanban')] },
  { name: 'PowerPoint', category: 'business', aliases: [w('power\\s*point'), w('ms\\s+ppt'), w('google\\s+slides')] },
  { name: 'Business Writing', category: 'business', aliases: [w('business\\s+writing'), w('report\\s+writing'), w('email\\s+writing')] },

  /* ------------------------------ Marketing ------------------------------ */
  { name: 'Digital Marketing', category: 'marketing', aliases: [w('digital\\s+marketing'), w('online\\s+marketing'), w('performance\\s+marketing'), w('social\\s+media\\s+marketing'), w('google\\s+ads'), w('meta\\s+ads'), w('email\\s+marketing')] },
  { name: 'SEO Basics', category: 'marketing', aliases: [w('seo'), w('search\\s+engine\\s+optimi[sz]ation')] },
  { name: 'Content Strategy', category: 'marketing', aliases: [w('content\\s+(?:strategy|marketing|planning|calendar)')] },
  { name: 'Analytics', category: 'marketing', aliases: [w('google\\s+analytics'), w('ga4'), w('web\\s+analytics'), w('marketing\\s+analytics')] },
  { name: 'Copywriting', category: 'marketing', aliases: [w('copy\\s*writing'), w('copywriter'), w('ad\\s+copy')] },
  { name: 'A/B Testing', category: 'marketing', aliases: [w('a\\s*/\\s*b\\s+test(?:ing|s)?'), w('split\\s+test(?:ing|s)?')] },

  /* -------------------------------- Finance ------------------------------ */
  { name: 'Financial Accounting', category: 'finance', aliases: [w('financial\\s+accounting'), w('accounting'), w('financial\\s+statements?'), w('tally'), w('book\\s*keeping')] },
  { name: 'Ratio Analysis', category: 'finance', aliases: [w('ratio\\s+analysis'), w('financial\\s+ratios?')] },
  { name: 'Financial Modeling', category: 'finance', aliases: [w('financial\\s+model(?:l)?ing'), w('dcf'), w('valuation')] },
  { name: 'Data Accuracy', category: 'finance', aliases: [w('data\\s+accuracy'), w('data\\s+validation'), w('reconciliation'), w('data\\s+quality')] },
];

const BY_NAME = new Map(SKILL_TAXONOMY.map((s) => [s.name.toLowerCase(), s]));

/** Canonical definition for a skill name, case-insensitive. Also resolves aliases ("ReactJS" → React). */
export function findSkillDefinition(name: string): SkillDefinition | undefined {
  const key = name.trim().toLowerCase();
  const direct = BY_NAME.get(key);
  if (direct) return direct;
  const trimmed = name.trim();
  if (!trimmed) return undefined;
  return SKILL_TAXONOMY.find((def) => !def.allOf && def.aliases.some((p) => fullMatch(p, trimmed)));
}

function fullMatch(pattern: RegExp, text: string): boolean {
  const m = text.match(pattern);
  return Boolean(m && m.index === 0 && m[0].length === text.length);
}

/** Canonical name for a skill ("JS" → "JavaScript"); unknown skills keep their own tidy wording. */
export function canonicalSkill(name: string): string {
  return findSkillDefinition(name)?.name ?? name.trim().replace(/\s+/g, ' ');
}

/** Definition for any requirement name. Unknown skills match their literal wording only. */
export function definitionFor(name: string): SkillDefinition {
  const known = findSkillDefinition(name);
  if (known) return known;
  const trimmed = name.trim().replace(/\s+/g, ' ');
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return { name: trimmed, category: 'tools', aliases: [w(escaped)] };
}

export function isKnownSkill(name: string): boolean {
  return Boolean(findSkillDefinition(name));
}

export interface SkillMention {
  skill: string;
  category: SkillCategory;
  matchedText: string;
}

/** Every distinct (non-combined) taxonomy skill mentioned in one line of text. */
export function findSkillMentions(line: string): SkillMention[] {
  const found: SkillMention[] = [];
  for (const def of SKILL_TAXONOMY) {
    if (def.allOf) continue;
    for (const pattern of def.aliases) {
      const m = line.match(pattern);
      if (m) {
        found.push({ skill: def.name, category: def.category, matchedText: m[0].trim() });
        break;
      }
    }
  }
  return found;
}

/** Skill mentions with their position in the line, in reading order. */
export function findSkillMentionsAt(line: string): (SkillMention & { index: number })[] {
  const found: (SkillMention & { index: number })[] = [];
  for (const def of SKILL_TAXONOMY) {
    if (def.allOf) continue;
    let best: { index: number; text: string } | null = null;
    for (const pattern of def.aliases) {
      const m = pattern.exec(line);
      if (m && (best === null || m.index < best.index)) best = { index: m.index, text: m[0] };
    }
    if (best) found.push({ skill: def.name, category: def.category, matchedText: best.text.trim(), index: best.index });
  }
  return found.sort((a, b) => a.index - b.index);
}

/** Whether a line mentions the given skill; returns the matched wording or null. */
export function lineMentions(def: SkillDefinition, line: string): string | null {
  for (const pattern of def.aliases) {
    const m = line.match(pattern);
    if (m) return m[0].trim();
  }
  return null;
}

/** Splits text into short evidence lines (lines / sentences / bullet items). */
export function evidenceLines(text: string): string[] {
  return text
    .split(/\r?\n|(?<=[.;])\s+(?=[A-Z])|\s[•▪●◦·]\s/)
    .map((line) => line.replace(/^[\s•▪●◦·\-–*]+/, '').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 1);
}
