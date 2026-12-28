import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assessmentTagsFor, formatDuration, isUnusuallyShort, QUESTION_TAGS, skillLevel, skillPerformance } from '../src/lib/assessment/policy';
import { academicEndYear, analyseEligibility, summarise } from '../src/lib/eligibility/engine';
import { assessmentReadiness } from '../src/lib/eligibility/threshold';
import { requirementsForOpportunity } from '../src/lib/opportunities/requirements';
import { parseResumeText } from '../src/lib/resume/parse';
import { skillEvidence } from '../src/lib/skills/evidence';
import type { Opportunity, RequirementCheck } from '../src/types/saarthi';
import { readFileSync, readdirSync } from 'node:fs';

const DEC_2026 = new Date('2026-12-28T06:00:00Z');

const RESUME = `Asha Verma
asha@example.test | +91 9876543210 | Pune, Maharashtra
EDUCATION
B.Tech in Computer Science, Test Institute of Technology, 2024 - 2028
CGPA: 8.4/10
TECHNICAL SKILLS
Programming Languages: Python, SQL
Libraries Pandas, NumPy, Scikit-learn
Visualisation Matplotlib, Seaborn
Tools Jupyter Notebook, Git
Core: Statistics, Probability
PROJECTS
Movie Review Classifier - Python, NLP
Built an NLP pipeline to classify 5000 reviews using Scikit-learn.
Sales Explorer - Pandas, Matplotlib
Performed exploratory data analysis (EDA) and plotted monthly trends with Matplotlib.
CERTIFICATIONS & LEARNING
Python for Everybody - Coursera (2025)
Currently learning deep learning fundamentals
ADDITIONAL INFORMATION
Open to relocation
Languages: English, Hindi
`;
const parsed = parseResumeText(RESUME, { now: DEC_2026 });

function job(patch: Partial<Opportunity>): Opportunity {
  return {
    id: 'co-test', title: 'Data Scientist Intern', company: 'Nakshatra Demo Systems', companyInitials: 'ND', companySector: '', companyAccent: '#000', type: 'Internship',
    category: '', location: '', workMode: 'Remote', tabGroup: 'recent', postedLabel: '', deadlineLabel: '', stipendOrCtc: '', summary: '', responsibilities: [],
    mandatorySkills: [], preferredSkills: [], eligibilityCriteria: [], applicationInstructions: [], assessmentModuleId: 'assess-ai-core', source: 'company', ...patch,
  };
}
const EIGHT = ['Python', 'SQL', 'Statistics', 'Probability', 'Pandas', 'NumPy', 'EDA', 'Machine Learning'];
const check = (patch: Partial<Opportunity>, now = DEC_2026) => analyseEligibility(job(patch), RESUME, parsed, {}, { now });
const byName = (list: RequirementCheck[], name: string) => list.find((r) => r.requirement === name)!;

/* ---- parser (items 14-16) ---- */

test('labels printed next to skills are separated from the skill', () => {
  const names = parsed.skills.map((s) => s.skill);
  for (const skill of ['Matplotlib', 'Seaborn', 'Jupyter Notebook', 'Git', 'Pandas']) assert.ok(names.includes(skill), skill);
  assert.deepEqual(names.filter((n) => /visuali|tools|librar/i.test(n)), []);
});

test('only real projects are in Projects', () => {
  assert.deepEqual(parsed.projectEntries!.map((p) => p.title), ['Movie Review Classifier', 'Sales Explorer']);
  assert.deepEqual(parsed.certifications!.map((c) => c.name), ['Python for Everybody']);
});

test('spoken languages right after the projects do not become a project', () => {
  const p = parseResumeText('A B\nPROJECTS\nShop App - React\nBuilt a shop app.\nLanguages: English, Telugu\nLANGUAGES\nEnglish, Hindi', { now: DEC_2026 });
  assert.deepEqual(p.projectEntries!.map((x) => x.title), ['Shop App']);
  assert.ok(!p.skills.some((s) => /english|hindi/i.test(s.skill)));
});

test('a "Languages" group label inside the skills section keeps its programming languages', () => {
  const p = parseResumeText('A B\nSKILLS\nLanguages\nPython, Java\nTools\nGit', { now: DEC_2026 });
  assert.deepEqual(p.skills.map((s) => s.skill).sort(), ['Git', 'Java', 'Python']);
});

test('"currently learning" is Learning, not a proven skill', () => {
  assert.ok(!parsed.skills.some((s) => s.skill === 'Deep Learning'));
  assert.deepEqual(parsed.learningSkills!.map((s) => s.skill), ['Deep Learning']);
  const r = byName(check({ mandatorySkills: ['Deep Learning'] }).requirements, 'Deep Learning');
  assert.equal(r.status, 'Missing');
  assert.equal(r.proficiency, 'learning');
});

test('"Machine Learning:" as a label is not a learning cue; "Docker (learning)" is', () => {
  const p = parseResumeText('A B\nSKILLS\nMachine Learning: Scikit-learn, TensorFlow\nReact, Docker (learning)', { now: DEC_2026 });
  const names = p.skills.map((s) => s.skill);
  assert.ok(names.includes('Scikit-Learn') && names.includes('React'));
  assert.ok(!names.includes('Docker'));
});

test('demonstrated and claimed skills are told apart', () => {
  const reqs = check({ mandatorySkills: ['Matplotlib', 'NumPy'] }).requirements;
  assert.equal(byName(reqs, 'Matplotlib').proficiency, 'demonstrated');
  assert.equal(byName(reqs, 'NumPy').proficiency, 'claimed');
});

/* ---- eligibility (items 5-9) ---- */

test('all 8 mandatory skills keep their own row and wording', () => {
  const { requirements } = check({ mandatorySkills: EIGHT });
  assert.deepEqual(requirements.filter((r) => r.category === 'skill').map((r) => r.requirement), EIGHT);
  assert.equal(new Set(requirements.map((r) => r.id)).size, requirements.length);
  for (const s of ['Probability', 'EDA', 'Statistics']) assert.equal(byName(requirements, s).status, 'Met', s);
});

test('two names for the same skill stay two rows', () => {
  const reqs = requirementsForOpportunity(job({ mandatorySkills: ['EDA', 'Exploratory Data Analysis', 'Data Analysis'] }));
  assert.deepEqual(reqs.map((r) => r.requirement), ['EDA', 'Exploratory Data Analysis', 'Data Analysis']);
});

test('eligibility and skill evidence agree for every skill', () => {
  const skills = [...EIGHT, 'Matplotlib', 'NLP', 'React', 'Deep Learning', 'HTML & CSS', 'Java or Python'];
  const { requirements } = check({ mandatorySkills: skills });
  for (const skill of skills) {
    const e = skillEvidence(skill, parsed);
    const found = e.proficiency === 'demonstrated' || e.proficiency === 'claimed';
    assert.equal(byName(requirements, skill).status === 'Met', found, skill);
  }
});

test('project evidence names the project and quotes it', () => {
  const nlp = skillEvidence('NLP', parsed);
  assert.equal(nlp.projects[0].sourceLabel, 'Project: Movie Review Classifier');
  assert.match(nlp.projects.map((p) => p.evidence).join(' '), /NLP/);
  assert.ok(skillEvidence('EDA', parsed).projects.length > 0);
});

test('"Java or Python" is one requirement met by either skill; "HTML/CSS" needs both', () => {
  const { requirements } = check({ mandatorySkills: ['Java or Python', 'HTML/CSS'] });
  assert.equal(byName(requirements, 'Java or Python').status, 'Met');
  assert.equal(byName(requirements, 'HTML/CSS').status, 'Missing');
});

test('a 2028 graduate is not a final-year student in December 2026', () => {
  assert.equal(academicEndYear(DEC_2026), 2027);
  const criteria = ['Final-year B.Tech students'];
  assert.equal(check({ eligibilityCriteria: criteria }).requirements[0].status, 'Missing');
  assert.equal(check({ eligibilityCriteria: criteria }, new Date('2027-09-01')).requirements[0].status, 'Met');
  assert.equal(check({ eligibilityCriteria: ['Pre-final year B.Tech students'] }).requirements[0].status, 'Met');
  assert.equal(check({ eligibilityCriteria: ['Pre-final or final-year students'] }).requirements[0].status, 'Met');
});

test('fresher wording is met without work experience', () => {
  const r = check({ eligibilityCriteria: ['Experience: Fresher (0 years)'] }).requirements[0];
  assert.equal(r.category, 'experience');
  assert.equal(r.status, 'Met');
});

test('results from the previous engine version are still summarised correctly', () => {
  const old = [{ id: 'a', kind: 'preferred', requirement: 'X', status: 'Missing', evidence: '', reason: '', blocking: false, engineVersion: 2 }] as RequirementCheck[];
  assert.equal(summarise(old, {}).overall, 'eligible');
});

/* ---- threshold (item 12) ---- */

const skillRow = (status: RequirementCheck['status'], i: number) => ({ id: `s${i}`, kind: 'mandatory', level: 'mandatory', category: 'skill', requirement: `S${i}`, status, evidence: '', reason: '', blocking: status !== 'Met' }) as RequirementCheck;
const rows = (met: number, total: number) => Array.from({ length: total }, (_, i) => skillRow(i < met ? 'Met' : 'Missing', i));

test('80% threshold: 4 of 5 passes, 79% and less does not', () => {
  assert.equal(assessmentReadiness(rows(4, 5)).allowed, true);
  assert.equal(assessmentReadiness(rows(15, 19)).percentage, 78);
  assert.equal(assessmentReadiness(rows(15, 19)).allowed, false);
  assert.match(assessmentReadiness(rows(3, 5)).message, /^Not Eligible/);
});

test('a missing mandatory degree blocks the assessment even at 100% skill match', () => {
  const degree = { ...skillRow('Missing', 9), id: 'e', category: 'education', kind: 'criterion', requirement: 'B.Tech' } as RequirementCheck;
  const r = assessmentReadiness([...rows(5, 5), degree]);
  assert.equal(r.percentage, 100);
  assert.equal(r.allowed, false);
});

/* ---- assessment (items 10, 11, 20) ---- */

test('fewer than three answered questions is Limited Evidence', () => {
  assert.equal(skillLevel(0, 0), 'Not Assessed');
  assert.equal(skillLevel(1, 1), 'Limited Evidence');
  assert.equal(skillLevel(2, 0), 'Limited Evidence');
  assert.equal(skillLevel(3, 3), 'Demonstrated');
  assert.equal(skillLevel(3, 2), 'Needs Improvement');
});

test('earlier attempts are added only until there is enough evidence', () => {
  const a = (day: string, correct: number, total: number) => ({ submittedAt: `2026-12-${day}T00:00:00Z`, moduleTitle: 'M', skillResults: { SQL: { correct, total, answered: total } } });
  const [one] = skillPerformance([a('01', 0, 5), a('02', 1, 1), a('03', 2, 2)]);
  assert.deepEqual([one.answered, one.correct, one.level], [3, 3, 'Demonstrated']);
});

test('every question tag exists in the bank and the bank has no unknown tag', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const sql = readdirSync(dir).filter((f) => /bank/.test(f)).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const tags = new Set([...sql.matchAll(/^\('[a-z]+-\d+', '[a-z-]+', '(?:Technical MCQ|Scenario-Based|Core Concept)', '([^']+)'/gm)].map((m) => m[1]));
  assert.deepEqual([...tags].sort(), [...QUESTION_TAGS].sort());
});

test('skills map to relevant question tags', () => {
  assert.deepEqual(assessmentTagsFor('HTML5'), ['HTML & CSS']);
  assert.deepEqual(assessmentTagsFor('EDA'), ['Exploratory Data Analysis']);
  assert.deepEqual(assessmentTagsFor('Lead generation'), ['Lead Generation']);
  assert.deepEqual(assessmentTagsFor('AutoCAD'), []);
});

test('time taken is readable and very short attempts are noted', () => {
  assert.equal(formatDuration(252), '4 min 12 s');
  assert.equal(isUnusuallyShort(40, 5), true);
  assert.equal(isUnusuallyShort(300, 5), false);
});

test('the name is kept when the next line starts with a lower-case email, and B.Tech is not a website', () => {
  const parsed = parseResumeText('Asha Verma\nasha@mail.example | +91 9000000000 | Pune\nEDUCATION\nB.Tech in Information Technology\nSKILLS\nPython');
  assert.equal(parsed.candidateName, 'Asha Verma');
  assert.equal(parsed.email, 'asha@mail.example');
  assert.equal(parsed.portfolioUrl, '');
  assert.equal(parseResumeText('Asha Verma\nasha@mail.example\nhttps://asha.tech\nSKILLS\nPython').portfolioUrl, 'https://asha.tech');
});
