import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { SAMPLE_LEARNING_RESOURCES, SAMPLE_OPPORTUNITIES } from '../src/data/demoData';
import { analyseEligibility } from '../src/lib/eligibility/engine';
import { composeExperience, composePay, displayStatus, splitExperience, splitPay } from '../src/lib/hr/compose';
import { classifySkillEvidence, recruiterWording } from '../src/lib/hr/evidence';
import { companyOpportunityToOpportunity } from '../src/lib/hr/opportunity';
import { locationKeys, matchesExperience, matchesSearch, minimumExperienceYears, skillKeys } from '../src/lib/opportunities/filters';
import { cleanDescription } from '../src/lib/opportunities/jooble';
import { parseExperienceRequirement } from '../src/lib/opportunities/requirements';
import { isDemoListing } from '../src/lib/opportunities/catalog';
import { buildCareerPlan } from '../src/lib/recommendations/career-plan';
import { buildProgressReport } from '../src/lib/report/pdf';
import { parseResumeText } from '../src/lib/resume/parse';
import { accountSkillReport, isEligibilityOutdated, resourcesForSkill } from '../src/lib/workspace/derive';
import type { AccountWorkspaceSnapshot, Opportunity } from '../src/types/saarthi';

const RESUME = `Test Student
student@example.edu
SKILLS
Languages: Python, SQL
Libraries: Matplotlib, Pandas
PROJECTS
Movie Review Classifier
- Built an NLP pipeline in Python with exploratory data analysis of 5,000 reviews
EDUCATION
B.Tech in Computer Science, Test Institute, 2028
CERTIFICATIONS & LEARNING
Currently learning Docker`;

const listing = (over: Partial<Opportunity>): Opportunity => ({ ...SAMPLE_OPPORTUNITIES[0], ...over });
const live = (over: Partial<Opportunity>) =>
  listing({ source: 'jooble', type: 'Full-Time', eligibilityCriteria: [], mandatorySkills: [], preferredSkills: [], ...over });

describe('experience filter', () => {
  it('hides 8–15 year roles from the default entry-level view', () => {
    const senior = live({ title: 'Data Engineer', summary: 'We need 8-15 years of experience in data platforms.' });
    assert.equal(minimumExperienceYears(senior), 8);
    assert.equal(matchesExperience(senior, 'entry'), false);
    assert.equal(matchesExperience(senior, 'senior'), true);
    assert.equal(matchesExperience(senior, 'any'), true);
  });
  it('keeps fresher roles, and treats an unstated senior title as experienced', () => {
    assert.equal(matchesExperience(live({ title: 'Trainee', summary: 'Freshers can apply.' }), 'entry'), true);
    assert.equal(matchesExperience(live({ title: 'Analyst', summary: 'Prepare reports.' }), 'entry'), true);
    assert.equal(matchesExperience(live({ title: 'Senior Data Scientist', summary: 'Lead the team.' }), 'entry'), false);
  });
  it('uses the structured minimum of a company posting', () => {
    assert.equal(matchesExperience(listing({ source: 'company', minExperienceYears: 4 }), 'entry'), false);
    assert.equal(matchesExperience(listing({ source: 'company', minExperienceYears: 0 }), 'entry'), true);
  });
  it('every sample listing is visible by default', () => {
    for (const o of SAMPLE_OPPORTUNITIES) assert.equal(matchesExperience(o, 'entry'), true, o.title);
  });
});

describe('normalised filters', () => {
  it('Bangalore, Bengaluru and "Bengaluru, India" are one location', () => {
    for (const l of ['Bangalore', 'Bengaluru', 'Bengaluru, India', 'bangalore, Karnataka']) assert.deepEqual(locationKeys(l), ['Bengaluru'], l);
    assert.deepEqual(locationKeys('Pune / Mumbai'), ['Pune', 'Mumbai']);
    assert.deepEqual(locationKeys('India'), ['India']);
  });
  it('skill spellings share one key and search finds either spelling', () => {
    const o = listing({ location: 'Bangalore', mandatorySkills: ['Scikit-learn', 'scikit learn'], preferredSkills: [] });
    assert.deepEqual(skillKeys(o), ['Scikit-Learn']);
    assert.equal(matchesSearch(o, 'bengaluru'), true);
    assert.equal(matchesSearch(o, 'sklearn'), true);
    assert.equal(matchesSearch(o, 'kubernetes'), false);
  });
});

describe('job descriptions', () => {
  it('keeps paragraphs, line breaks and bullets, and drops markup', () => {
    assert.equal(cleanDescription('<p>About&nbsp;us</p><ul><li>Python</li><li>SQL</li></ul>'), 'About us\n\n• Python\n• SQL');
    assert.equal(cleanDescription('Line one.\r\n\r\nLine two.'), 'Line one.\n\nLine two.');
    assert.doesNotMatch(cleanDescription('<script>alert(1)</script>Hi'), /</);
  });
});

describe('opportunity form fields', () => {
  it('composes pay and splits older text without losing anything', () => {
    assert.equal(composePay('20000', 'per month'), '₹20,000 per month');
    assert.equal(composePay('₹3,00,000 - 4,50,000', 'per year'), '₹3,00,000 – ₹4,50,000 per year');
    assert.equal(composePay('', 'per month'), '');
    assert.deepEqual(splitPay('₹25,000 per month'), { amount: '₹25,000', period: 'per month' });
    assert.deepEqual(splitPay('4-6 LPA + bonus'), { amount: '4-6 LPA + bonus', period: '' });
    assert.equal(composePay('4-6 LPA + bonus', ''), '4-6 LPA + bonus');
  });
  it('composes experience that the eligibility check reads back correctly', () => {
    const cases: [number | null, number | null, string, number | null][] = [
      [0, 0, 'Freshers', 0], [0, 1, '0–1 years', 0], [2, 4, '2–4 years', 24], [1, 1, '1 year', 12], [3, null, '3+ years', 36], [null, 2, '0–2 years', 0], [null, null, '', null],
    ];
    for (const [min, max, text, months] of cases) {
      assert.equal(composeExperience(min, max), text);
      if (text) assert.equal(parseExperienceRequirement(`Experience: ${text}`), months, text);
    }
    assert.deepEqual(splitExperience('0–1 years'), { min: 0, max: 1 });
    assert.deepEqual(splitExperience('Prior internship'), { min: null, max: null });
  });
  it('a published role expires the day after its deadline (India time)', () => {
    const row = { status: 'published' as const, application_deadline: '2026-12-28' };
    assert.equal(displayStatus(row, new Date('2026-12-28T18:00:00Z')), 'published');
    assert.equal(displayStatus(row, new Date('2026-12-28T18:31:00Z')), 'expired');
    assert.equal(displayStatus({ ...row, status: 'closed' }, new Date('2027-02-01')), 'closed');
  });
});

describe('demo companies', () => {
  const posting = {
    id: 'co-0123456789abcdef0123456789abcdef', title: 'Data Intern', description: 'Work with data.', category: '', mandatorySkills: ['Python'], preferredSkills: [],
    experience: '', qualification: '', location: 'Pune', workMode: 'Hybrid', employmentType: 'Internship', stipendOrCtc: '', applicationDeadline: null, publishedAt: null,
    companyName: 'Nakshatra Demo Systems', companyWebsite: '', companyIndustry: '',
  };
  it('are flagged; real company listings are not', () => {
    assert.equal(isDemoListing(companyOpportunityToOpportunity({ ...posting, isDemo: true })), true);
    assert.equal(isDemoListing(companyOpportunityToOpportunity(posting)), false);
    assert.equal(isDemoListing(SAMPLE_OPPORTUNITIES[0]), true);
  });
});

describe('student and recruiter views agree', () => {
  const skills = ['Matplotlib', 'NLP', 'Exploratory Data Analysis', 'Docker', 'Kubernetes'];
  const parsed = parseResumeText(RESUME);
  const opp = listing({ id: 'opp-x', mandatorySkills: skills, preferredSkills: [], eligibilityCriteria: [], summary: '' });
  const checks = analyseEligibility(opp, RESUME, parsed).requirements;
  const evidence = classifySkillEvidence(skills, parsed, []);
  it('same result per skill, in the listing’s own wording', () => {
    assert.deepEqual(evidence.map((e) => e.skill), skills);
    for (const e of evidence) {
      const check = checks.find((c) => c.requirement === e.skill)!;
      assert.equal(check.status === 'Met', e.proficiency === 'claimed' || e.proficiency === 'demonstrated', e.skill);
    }
  });
  it('custom skills outside the skill list agree too, wherever the resume shows them', () => {
    const text = `Test Student\nstudent@example.edu\nSKILLS\nPython, Verilog\nPROJECTS\nTraffic Controller\n- Built a traffic light controller in Verilog on an FPGA board\n- Modelled the circuit in Simulink\nCERTIFICATIONS\nCertificate in Labview programming\nEDUCATION\nB.Tech, ABC College, 2023 - 2027\n`;
    const custom = ['Verilog', 'Simulink', 'Labview', 'Quartus'];
    const stored = parseResumeText(text);
    const result = analyseEligibility({ ...opp, mandatorySkills: custom }, text, stored).requirements;
    const by = Object.fromEntries(classifySkillEvidence(custom, stored, [], result).map((e) => [e.skill, e]));
    for (const skill of custom) {
      const check = result.find((c) => c.requirement === skill)!;
      assert.equal(check.status === 'Met', by[skill].proficiency !== null, skill);
    }
    assert.ok(by.Verilog.claimed);
    assert.match(by.Verilog.supported[0].evidence, /traffic light controller/);
    assert.equal(by.Verilog.proficiency, 'demonstrated');
    assert.equal(by.Simulink.claimed, null);
    assert.match(by.Simulink.supported[0].evidence, /Simulink/);
    assert.equal(by.Labview.certifications.length, 1);
    assert.equal(by.Quartus.proficiency, null);
  });
  it('project evidence names the project text; learning is not proof', () => {
    const by = Object.fromEntries(evidence.map((e) => [e.skill, e]));
    assert.match(by.NLP.supported[0].evidence, /NLP pipeline/);
    assert.ok(by.Matplotlib.claimed);
    assert.equal(by.Docker.proficiency, 'learning');
    assert.equal(by.Kubernetes.proficiency, null);
  });
  it('recruiter messages never address the recruiter as the candidate', () => {
    for (const c of checks) assert.doesNotMatch(recruiterWording(c.reason), /\byou(?:r|rself)?\b/i, c.reason);
    assert.equal(
      recruiterWording('A resume cannot confirm this. Check it yourself and add a clarification if it applies to you.'),
      'A resume cannot confirm this. Confirm this with the candidate.'
    );
  });
});

describe('skill report, plan and PDF', () => {
  const parsed = parseResumeText(RESUME);
  const result = (correct: number, answered: number) => ({ correct, total: answered, answered });
  const snapshot = {
    profile: { fullName: 'Test Student', email: 'student@example.edu', degree: '', branch: '', institution: '' },
    plan: 'premium', planAccess: { source: 'premium' }, saved: [], applications: [],
    modules: [{ id: 'assess-data-core', title: 'Data', skills: ['SQL', 'Python', 'Pandas', 'Matplotlib'] }],
    resumes: [{ id: 'new', parsed }],
    eligibility: [
      { opportunityId: 'opp-x', opportunity: listing({ id: 'opp-x', title: 'Role X' }), resumeId: 'old', updatedAt: '2026-12-01T00:00:00Z', overall: 'not_eligible', metCount: 0, missingCount: 1, unclearCount: 0, clarifications: {}, requirements: [{ id: 'r', kind: 'mandatory', category: 'skill', requirement: 'Tableau', status: 'Missing', blocking: true, evidence: '', reason: '' }] },
      { opportunityId: 'opp-x', opportunity: listing({ id: 'opp-x', title: 'Role X' }), resumeId: 'new', updatedAt: '2026-12-02T00:00:00Z', overall: 'not_eligible', metCount: 0, missingCount: 1, unclearCount: 0, clarifications: {}, requirements: [{ id: 'r', kind: 'mandatory', category: 'skill', requirement: 'React', status: 'Missing', blocking: true, evidence: '', reason: '' }] },
    ],
    attempts: [{ id: 'a', moduleId: 'assess-data-core', moduleTitle: 'Data', status: 'submitted', submittedAt: '2026-12-03T00:00:00Z', score: 5, total: 8, percentage: 62.5, autoSubmitted: false, skillResults: { Python: result(3, 3), SQL: result(1, 3), Pandas: result(2, 2) } }],
  } as unknown as AccountWorkspaceSnapshot;

  it('levels follow the three-question minimum and each entry is complete', () => {
    const by = Object.fromEntries(accountSkillReport(snapshot).map((s) => [s.skill, s]));
    assert.equal(by.Python.demonstrationLevel, 'Demonstrated');
    assert.equal(by.SQL.demonstrationLevel, 'Needs Improvement');
    assert.equal(by.Pandas.demonstrationLevel, 'Limited Evidence');
    assert.equal(by.Matplotlib.demonstrationLevel, 'Not Assessed');
    for (const s of Object.values(by)) assert.ok(s.recommendation && typeof s.questionsAttempted === 'number' && typeof s.correctAnswers === 'number', s.skill);
  });
  it('the plan uses the latest resume’s result only', () => {
    const plan = buildCareerPlan(snapshot);
    const focus = plan.focusSkills.map((f) => f.skill);
    assert.ok(focus.includes('React') && !focus.includes('Tableau'));
    assert.equal(plan.closestRoles.length, 1);
    assert.ok(plan.focusSkills.find((f) => f.skill === 'React')!.resources.length > 0, 'React has a resource');
    assert.equal(isEligibilityOutdated(snapshot.eligibility[0], 'new'), true);
  });
  it('a role with no matching skill does not steer the plan when a closer role exists', () => {
    const requirement = (skill: string, status: string) => ({ id: skill, kind: 'mandatory', category: 'skill', requirement: skill, status, blocking: true, evidence: '', reason: '' });
    const near = { ...snapshot.eligibility[1], opportunityId: 'near', opportunity: listing({ id: 'near', title: 'Near' }), requirements: [requirement('Python', 'Met'), requirement('Excel', 'Missing')] };
    const plan = buildCareerPlan({ ...snapshot, eligibility: [...snapshot.eligibility, near] } as unknown as AccountWorkspaceSnapshot);
    assert.deepEqual(plan.closestRoles.map((r) => r.title), ['Near']);
    const focus = plan.focusSkills.map((f) => f.skill);
    assert.ok(focus.includes('Excel') && !focus.includes('React'));
  });
  it('builds a readable PDF', async () => {
    const pdf = await PDFDocument.load(await buildProgressReport(snapshot));
    assert.ok(pdf.getPageCount() >= 1);
  });
});

describe('learning resources', () => {
  it('no general catalogue pages, unique ids, https links', () => {
    const generic = ['https://nptel.ac.in/courses', 'https://developer.mozilla.org/en-US/docs/Learn'];
    const ids = SAMPLE_LEARNING_RESOURCES.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const r of SAMPLE_LEARNING_RESOURCES) {
      assert.ok(r.referenceUrl.startsWith('https://'), r.id);
      assert.ok(!generic.includes(r.referenceUrl.replace(/\/$/, '')), r.id);
      assert.equal(Boolean(r.subject), r.referenceUrl.includes('youtube.com'), r.id);
    }
  });
  it('YouTube subjects cover the requested topics', () => {
    const subjects = new Set(SAMPLE_LEARNING_RESOURCES.map((r) => r.subject));
    for (const s of ['Python', 'SQL', 'Statistics', 'Machine Learning', 'Artificial Intelligence']) assert.ok(subjects.has(s), s);
    assert.ok(resourcesForSkill('React').some((r) => r.id === 'res-react-learn'));
  });
});

describe('skill detection in project names', () => {
  it('a project about sales data is not a sales skill', () => {
    const names = (line: string) => parseResumeText(`Test Student\nPROJECTS\n${line}\n- Built with Python`).skills.map((s) => s.skill);
    assert.ok(!names('Sales Explorer').includes('Sales'));
    assert.ok(!names('Sales Prediction using Python').includes('Sales'));
    assert.ok(names('Led B2B sales for the college fest').includes('Sales'));
  });
});
