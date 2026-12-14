/**
 * Skill taxonomy shared by resume parsing, eligibility matching and job
 * listing analysis.
 *
 * - `patterns`: wording that counts as direct evidence of the skill,
 *   including equivalent terminology (e.g. "JS" for JavaScript, "MS Excel").
 * - `allOf`: every pattern group must be present (e.g. HTML *and* CSS).
 * - `related`: other canonical skills that suggest, but do not prove, this
 *   skill. They produce an "Unclear" result, never "Met".
 */
export interface SkillDefinition {
  name: string;
  patterns: RegExp[];
  allOf?: RegExp[][];
  related?: string[];
}

const w = (source: string) => new RegExp(`(?<![A-Za-z0-9])(?:${source})(?![A-Za-z0-9])`, 'i');

export const SKILL_TAXONOMY: SkillDefinition[] = [
  // Software development
  {
    name: 'HTML & CSS',
    patterns: [w('html\\s*(?:5)?\\s*(?:&|and|/|,)\\s*css\\s*(?:3)?')],
    allOf: [[w('html5?')], [w('css3?'), w('tailwind(?:\\s*css)?'), w('sass|scss'), w('bootstrap')]],
    related: ['JavaScript'],
  },
  { name: 'JavaScript', patterns: [w('javascript'), w('js'), w('ecmascript'), w('es6'), w('es2015')], related: ['TypeScript', 'Node.js', 'React'] },
  { name: 'TypeScript', patterns: [w('typescript')], related: ['JavaScript'] },
  { name: 'React', patterns: [w('react(?:\\.?js)?'), w('react\\s+native'), w('next\\.?js')], related: ['JavaScript', 'Angular', 'Vue.js'] },
  { name: 'Angular', patterns: [w('angular(?:\\.?js)?')], related: ['React', 'TypeScript'] },
  { name: 'Vue.js', patterns: [w('vue(?:\\.?js)?')], related: ['React', 'JavaScript'] },
  { name: 'Tailwind CSS', patterns: [w('tailwind(?:\\s*css)?')], related: ['HTML & CSS'] },
  { name: 'Git', patterns: [w('git'), w('github'), w('gitlab'), w('bitbucket'), w('version control')] },
  { name: 'REST APIs', patterns: [w('rest(?:ful)?\\s*apis?'), w('restful'), w('rest\\s+services?'), w('api\\s+(?:development|integration|design)'), w('apis')], related: ['Node.js'] },
  { name: 'Node.js', patterns: [w('node(?:\\.?js)?'), w('express(?:\\.?js)?'), w('nestjs')], related: ['JavaScript'] },
  { name: 'Python', patterns: [w('python\\s*3?'), w('django'), w('flask'), w('fastapi')], related: ['Pandas'] },
  { name: 'Java', patterns: [w('java'), w('spring\\s*boot'), w('j2ee')] },
  { name: 'C++', patterns: [/(?<![A-Za-z0-9])c\+\+(?![A-Za-z0-9])/i, w('cpp')] },
  { name: 'Data Structures', patterns: [w('data\\s+structures?'), w('dsa'), w('algorithms?'), w('competitive programming')] },
  { name: 'SQL', patterns: [w('sql'), w('mysql'), w('postgres(?:ql)?'), w('sql\\s*server'), w('oracle\\s+db'), w('sqlite'), w('t-sql'), w('pl/sql')] },
  { name: 'PostgreSQL', patterns: [w('postgres(?:ql)?')], related: ['SQL'] },
  { name: 'MongoDB', patterns: [w('mongo\\s*db'), w('mongoose')], related: ['SQL'] },
  { name: 'Docker', patterns: [w('docker'), w('kubernetes'), w('k8s')] },
  { name: 'AWS', patterns: [w('aws'), w('amazon web services'), w('ec2'), w('s3')] },
  { name: 'Linux', patterns: [w('linux'), w('ubuntu'), w('bash'), w('shell scripting')] },
  { name: 'Accessibility Basics', patterns: [w('accessibility'), w('a11y'), w('wcag'), w('aria')] },
  { name: 'Testing', patterns: [w('unit test(?:ing|s)?'), w('jest'), w('pytest'), w('selenium'), w('test cases')] },

  // Data & AI
  { name: 'Data Analysis', patterns: [w('data\\s+analy(?:sis|tics|zing|sed|zed)'), w('exploratory data analysis'), w('eda'), w('data\\s+analyst')], related: ['Excel', 'SQL', 'Python', 'Statistics'] },
  { name: 'Excel', patterns: [w('(?:ms|microsoft|advanced)?\\s*excel'), w('spreadsheets?'), w('vlookup'), w('xlookup'), w('pivot\\s*tables?'), w('google sheets')] },
  { name: 'Power BI', patterns: [w('power\\s*bi'), w('dax')], related: ['Tableau', 'Excel'] },
  { name: 'Tableau', patterns: [w('tableau')], related: ['Power BI'] },
  { name: 'Statistics', patterns: [w('statistic(?:s|al)'), w('hypothesis testing'), w('regression'), w('probability'), w('anova')], related: ['Data Analysis'] },
  { name: 'Pandas', patterns: [w('pandas'), w('numpy')], related: ['Python'] },
  { name: 'Machine Learning', patterns: [w('machine\\s+learning'), w('ml'), w('deep\\s+learning'), w('neural\\s+networks?'), w('scikit[-\\s]?learn'), w('sklearn')], related: ['Python', 'Statistics'] },
  { name: 'NLP Basics', patterns: [w('nlp'), w('natural\\s+language\\s+processing'), w('text\\s+classification'), w('transformers?'), w('bert'), w('llms?')], related: ['Machine Learning'] },
  { name: 'PyTorch', patterns: [w('pytorch')], related: ['Machine Learning'] },
  { name: 'Scikit-Learn', patterns: [w('scikit[-\\s]?learn'), w('sklearn')], related: ['Machine Learning'] },
  { name: 'Technical Writing', patterns: [w('technical\\s+writing'), w('research\\s+papers?'), w('publications?'), w('documentation')] },

  // Design
  { name: 'Figma', patterns: [w('figma')], related: ['Prototyping'] },
  { name: 'Wireframing', patterns: [w('wire\\s*fram(?:e|es|ing)'), w('low[-\\s]fidelity'), w('mock\\s*ups?')], related: ['Figma'] },
  { name: 'User Flows', patterns: [w('user\\s+flows?'), w('user\\s+journeys?'), w('journey\\s+maps?'), w('task\\s+flows?')], related: ['Wireframing'] },
  { name: 'Design Systems', patterns: [w('design\\s+systems?'), w('component\\s+librar(?:y|ies)'), w('style\\s+guides?'), w('ui\\s+kits?')], related: ['Figma'] },
  { name: 'Prototyping', patterns: [w('prototyp(?:e|es|ing)'), w('high[-\\s]fidelity')], related: ['Figma'] },
  { name: 'WCAG Accessibility', patterns: [w('wcag'), w('accessibility'), w('a11y')] },
  { name: 'UX Research', patterns: [w('ux\\s+research'), w('usability\\s+test(?:ing|s)?'), w('user\\s+research'), w('user\\s+interviews?')] },

  // Business
  { name: 'Business Analysis', patterns: [w('business\\s+analy(?:sis|st|tics)'), w('requirements?\\s+gathering'), w('brd'), w('frd'), w('gap\\s+analysis')], related: ['Data Analysis', 'Documentation'] },
  { name: 'Documentation', patterns: [w('documentation'), w('documented'), w('srs'), w('brd'), w('technical\\s+writing'), w('report\\s+writing')] },
  { name: 'Communication', patterns: [w('communication(?:\\s+skills)?'), w('presentation\\s+skills'), w('public\\s+speaking'), w('stakeholder\\s+management'), w('client\\s+communication')] },
  { name: 'Process Mapping', patterns: [w('process\\s+mapping'), w('process\\s+maps?'), w('flowcharts?'), w('swim\\s*lanes?'), w('bpmn'), w('process\\s+improvement')], related: ['Business Analysis'] },
  { name: 'Agile Basics', patterns: [w('agile'), w('scrum'), w('kanban'), w('jira')] },
  { name: 'PowerPoint', patterns: [w('power\\s*point'), w('ms\\s+ppt'), w('google\\s+slides')] },
  { name: 'Business Writing', patterns: [w('business\\s+writing'), w('report\\s+writing'), w('email\\s+writing')] },

  // Marketing
  { name: 'Digital Marketing', patterns: [w('digital\\s+marketing'), w('online\\s+marketing'), w('performance\\s+marketing'), w('social\\s+media\\s+marketing'), w('google\\s+ads'), w('meta\\s+ads'), w('email\\s+marketing')], related: ['Content Strategy', 'SEO Basics'] },
  { name: 'SEO Basics', patterns: [w('seo'), w('search\\s+engine\\s+optimi[sz]ation'), w('keyword\\s+research')], related: ['Digital Marketing'] },
  { name: 'Content Strategy', patterns: [w('content\\s+(?:strategy|marketing|planning|calendar)'), w('content\\s+creation'), w('blog(?:s|ging)?')], related: ['Copywriting'] },
  { name: 'Analytics', patterns: [w('google\\s+analytics'), w('ga4'), w('web\\s+analytics'), w('marketing\\s+analytics'), w('analytics')], related: ['Data Analysis'] },
  { name: 'Copywriting', patterns: [w('copy\\s*writing'), w('copywriter'), w('ad\\s+copy')], related: ['Content Strategy'] },
  { name: 'A/B Testing', patterns: [w('a\\s*/\\s*b\\s+test(?:ing|s)?'), w('split\\s+test(?:ing|s)?'), w('experimentation')] },

  // Finance
  { name: 'Financial Accounting', patterns: [w('financial\\s+accounting'), w('accounting'), w('financial\\s+statements?'), w('balance\\s+sheets?'), w('tally'), w('book\\s*keeping'), w('gst')], related: ['Ratio Analysis'] },
  { name: 'Ratio Analysis', patterns: [w('ratio\\s+analysis'), w('financial\\s+ratios?'), w('financial\\s+statement\\s+analysis')], related: ['Financial Accounting'] },
  { name: 'Financial Modeling', patterns: [w('financial\\s+model(?:l)?ing'), w('dcf'), w('valuation'), w('forecasting')], related: ['Excel', 'Financial Accounting'] },
  { name: 'Data Accuracy', patterns: [w('data\\s+accuracy'), w('data\\s+validation'), w('reconciliation'), w('data\\s+quality'), w('attention\\s+to\\s+detail')] },
];

const BY_NAME = new Map(SKILL_TAXONOMY.map((s) => [s.name.toLowerCase(), s]));

/** Finds the canonical definition for a requirement name (case-insensitive). */
export function findSkillDefinition(name: string): SkillDefinition | undefined {
  return BY_NAME.get(name.trim().toLowerCase());
}

/** Generic definition for skills that are not in the taxonomy: match the literal wording. */
export function definitionFor(name: string): SkillDefinition {
  const known = findSkillDefinition(name);
  if (known) return known;
  const escaped = name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return { name: name.trim(), patterns: [w(escaped)] };
}

export interface SkillHit {
  matched: boolean;
  evidence: string;
  matchedText: string;
}

/** Splits text into short evidence lines (sentences / bullet lines). */
export function evidenceLines(text: string): string[] {
  return text
    .split(/\r?\n|(?<=[.;])\s+(?=[A-Z])|\s[•▪●◦·]\s/)
    .map((line) => line.replace(/^[\s•▪●◦·\-–*]+/, '').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 2);
}

function clip(line: string, max = 160): string {
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/** Looks for direct evidence of a skill in text. Evidence is the line where it was found. */
export function findSkillEvidence(def: SkillDefinition, lines: string[]): SkillHit {
  if (def.allOf) {
    const groupHits = def.allOf.map((group) => {
      for (const line of lines) {
        const pattern = group.find((p) => p.test(line));
        if (pattern) return { line, text: (line.match(pattern)?.[0] ?? '').trim() };
      }
      return null;
    });
    if (groupHits.every(Boolean)) {
      const unique = Array.from(new Set(groupHits.map((h) => h!.line)));
      return { matched: true, evidence: clip(unique.join(' … ')), matchedText: groupHits.map((h) => h!.text).join(' + ') };
    }
  }
  for (const line of lines) {
    for (const pattern of def.patterns) {
      const m = line.match(pattern);
      if (m) return { matched: true, evidence: clip(line), matchedText: m[0].trim() };
    }
  }
  return { matched: false, evidence: '', matchedText: '' };
}

/** All taxonomy skills found in the text, with evidence. */
export function extractSkills(text: string): { skill: string; evidence: string }[] {
  const lines = evidenceLines(text);
  const found: { skill: string; evidence: string }[] = [];
  for (const def of SKILL_TAXONOMY) {
    const hit = findSkillEvidence(def, lines);
    if (hit.matched) found.push({ skill: def.name, evidence: hit.evidence });
  }
  return found;
}
