import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { analyseEligibility, carryOverClarifications, isCurrentEligibility, summarise } from '../src/lib/eligibility/engine';
import { extractListingRequirements, requirementsForOpportunity } from '../src/lib/opportunities/requirements';
import { parseResumeText } from '../src/lib/resume/parse';
import { canonicalSkill, findSkillMentions } from '../src/lib/skills/taxonomy';
import { SAMPLE_OPPORTUNITIES } from '../src/data/demoData';
import { fixture, liveListing, NOW, opportunity, parsePdf } from './helpers';

const { text: sampleText, parsed: sample } = await parsePdf(fixture('sample-resume.pdf'));

function check(opp: Parameters<typeof analyseEligibility>[0], text = sampleText, parsed = sample, clarifications = {}) {
  const result = analyseEligibility(opp, text, parsed, clarifications);
  const by = (id: string) => result.requirements.find((r) => r.id === id);
  const missingMandatory = result.requirements.filter((r) => r.blocking && r.status === 'Missing').map((r) => r.requirement);
  return { ...result, by, missingMandatory };
}

describe('skill normalisation', () => {
  it('maps equivalent names to one canonical skill', () => {
    assert.equal(canonicalSkill('JS'), 'JavaScript');
    assert.equal(canonicalSkill('TS'), 'TypeScript');
    assert.equal(canonicalSkill('ReactJS'), 'React');
    assert.equal(canonicalSkill('React.js'), 'React');
    assert.equal(canonicalSkill('Node'), 'Node.js');
    assert.equal(canonicalSkill('NodeJS'), 'Node.js');
    assert.equal(canonicalSkill('HTML'), 'HTML5');
    assert.equal(canonicalSkill('CSS'), 'CSS3');
  });

  it('never treats distinct technologies as equivalent', () => {
    const skillsIn = (line: string) => findSkillMentions(line).map((m) => m.skill);
    assert.deepEqual(skillsIn('JavaScript'), ['JavaScript']);
    assert.deepEqual(skillsIn('Java'), ['Java']);
    assert.ok(!skillsIn('React').includes('Angular'));
    assert.ok(!skillsIn('MongoDB').includes('SQL'));
    assert.ok(!skillsIn('Django').includes('Python'));
    assert.ok(!skillsIn('HTML5').includes('React'));
    assert.ok(!skillsIn('Node.js developer').includes('JavaScript'), '".js" is not JavaScript');
    assert.ok(!skillsIn('Tailwind CSS').includes('CSS3'));
    assert.ok(!skillsIn('C++ and C#').includes('C'));
  });
});

describe('matching tests', () => {
  it('all required skills present → Eligible', () => {
    const r = check(opportunity({ mandatorySkills: ['JavaScript', 'React', 'HTML & CSS', 'Git'], preferredSkills: ['Node.js'] }));
    assert.equal(r.overall, 'eligible');
    assert.deepEqual(r.missingMandatory, []);
    const react = r.by('skill-react');
    assert.equal(react?.status, 'Met');
    assert.ok(react?.evidenceItems?.some((e) => e.source === 'Technical Skills'));
    assert.ok(react?.evidenceItems?.some((e) => e.source === 'Project: TaskFlow'));
    assert.equal(r.by('skill-html-css')?.status, 'Met', 'HTML & CSS is met by HTML5 + CSS3');
  });

  it('one mandatory skill missing → Not Eligible, and the skill is named', () => {
    const r = check(opportunity({ mandatorySkills: ['JavaScript', 'React', 'TypeScript'] }));
    assert.equal(r.overall, 'not_eligible');
    assert.deepEqual(r.missingMandatory, ['TypeScript']);
    assert.match(r.by('skill-typescript')?.reason ?? '', /JavaScript, which is a different skill/);
  });

  it('multiple mandatory skills missing → Not Eligible, all listed', () => {
    const r = check(opportunity({ mandatorySkills: ['React', 'Java', 'Angular', 'MongoDB'] }));
    assert.equal(r.overall, 'not_eligible');
    assert.deepEqual(r.missingMandatory.sort(), ['Angular', 'Java', 'MongoDB']);
  });

  it('only preferred skills missing → Eligible', () => {
    const r = check(opportunity({ mandatorySkills: ['Python', 'SQL'], preferredSkills: ['Docker', 'AWS', 'TypeScript'] }));
    assert.equal(r.overall, 'eligible');
    assert.deepEqual(r.missingMandatory, []);
    assert.equal(r.requirements.filter((x) => x.level === 'preferred' && x.status === 'Missing').length, 3);
    assert.ok(r.requirements.filter((x) => x.level === 'preferred').every((x) => !x.blocking));
  });

  it('no requirements stated → Needs Clarification with an honest explanation (never Not Eligible)', () => {
    const r = check(liveListing('Frontend Engineer', 'Join our growing team in Bengaluru. Great culture and learning opportunities.'));
    assert.equal(r.overall, 'needs_clarification');
    assert.equal(r.requirements.length, 1);
    assert.equal(r.requirements[0].id, 'listing-requirements');
    assert.match(r.requirements[0].reason, /does not state any skills, education or experience requirements/);
  });

  it('skills mentioned without any stated requirement → Needs Clarification even when all are found', () => {
    const r = check(liveListing('Frontend Developer Intern (React)', 'Work with React, JavaScript, HTML/CSS and Git. Remote friendly hybrid team.'));
    assert.equal(r.overall, 'needs_clarification');
    const listing = r.by('listing-requirements');
    assert.match(listing?.reason ?? '', /does not say which of them are required/);
    assert.match(listing?.reason ?? '', /Your resume shows React, JavaScript, HTML5, CSS3 and Git/);
    assert.ok(r.requirements.filter((x) => x.category === 'skill').every((x) => x.status === 'Met'));
  });

  it('never invents requirements from the job title', () => {
    const reqs = requirementsForOpportunity(liveListing('Senior Frontend Engineer (React / TypeScript)', 'We are hiring for our Pune office. Apply now.'));
    assert.deepEqual(reqs.filter((x) => x.category === 'skill'), []);
  });

  it('classifies mandatory, preferred and unclear wording in listing text', () => {
    const reqs = extractListingRequirements(
      'Required: HTML, CSS and JavaScript. Strong knowledge of React. Experience with TypeScript is a plus. You will build dashboards using Power BI. Nice to have: Docker'
    );
    const level = (skill: string) => reqs.find((x) => x.skill === skill)?.level;
    assert.equal(level('HTML5'), 'mandatory');
    assert.equal(level('CSS3'), 'mandatory');
    assert.equal(level('JavaScript'), 'mandatory');
    assert.equal(level('React'), 'mandatory');
    assert.equal(level('TypeScript'), 'preferred');
    assert.equal(level('Docker'), 'preferred');
    assert.equal(level('Power BI'), 'unclear');
    assert.ok(reqs.every((x) => x.evidence.length > 0), 'every requirement keeps its listing text');
  });

  it('live listing with explicit requirements is decided from them', () => {
    const r = check(liveListing('Web Developer Intern', 'Must have JavaScript and React. Knowledge of Node.js required. TypeScript is a plus.'));
    assert.equal(r.overall, 'eligible');
    assert.equal(r.by('skill-typescript')?.status, 'Missing');
    assert.equal(r.by('skill-typescript')?.blocking, false);
  });

  it('a skill mentioned without a requirement level, and absent from the resume, is unclear but does not change the required-skill match', () => {
    const r = check(liveListing('Analyst Intern', 'Must know Python. You will build dashboards using Power BI.'));
    assert.equal(r.overall, 'eligible');
    assert.equal(r.by('skill-power-bi')?.status, 'Unclear');
    assert.match(r.by('skill-power-bi')?.reason ?? '', /does not say whether it is required/);
  });

  it('Java is not JavaScript, React is not Angular, SQL is not MongoDB, HTML is not React', () => {
    const r = check(opportunity({ mandatorySkills: ['Java', 'Angular'] }));
    assert.equal(r.by('skill-java')?.status, 'Missing');
    assert.equal(r.by('skill-angular')?.status, 'Missing');

    const text = 'Neha Gupta\nSkills\nMongoDB, HTML5, Express.js\nProjects\nNotes App - MongoDB, HTML\nA notes application that stores and searches personal notes, with tags and a clean responsive interface for students.';
    const mongoOnly = parseResumeText(text, { now: NOW });
    const r2 = check(opportunity({ mandatorySkills: ['SQL', 'React'] }), text, mongoOnly);
    assert.equal(r2.by('skill-sql')?.status, 'Missing');
    assert.equal(r2.by('skill-react')?.status, 'Missing');
  });

  it('a distinct but related skill only gives Unclear, never Found (Django → Python, MySQL → SQL)', () => {
    const text = 'Skills\nDjango, MySQL\nExperience\nBackend Intern, Acme Labs, Jan 2026 - Mar 2026\nBuilt APIs with Django.';
    const parsed = parseResumeText(text, { now: NOW });
    const r = check(opportunity({ mandatorySkills: ['Python', 'SQL'] }), text, parsed);
    assert.equal(r.by('skill-python')?.status, 'Unclear');
    assert.equal(r.by('skill-sql')?.status, 'Unclear');
    assert.equal(r.overall, 'needs_clarification');
  });

  it('a skill mentioned only in the career objective is not counted as Found', () => {
    const text = 'Career Objective\nAspiring Angular developer.\nSkills\nHTML5, CSS3';
    const parsed = parseResumeText(text, { now: NOW });
    const r = check(opportunity({ mandatorySkills: ['Angular'] }), text, parsed);
    assert.equal(r.by('skill-angular')?.status, 'Unclear');
  });

  it('minimum experience: an internship of 3 months does not meet 2 years; projects are not counted', () => {
    const r = check(liveListing('Software Engineer', 'Minimum 2 years of experience in JavaScript development is required.'));
    assert.equal(r.overall, 'eligible', 'only required skills decide the 80% rule; experience is reported separately');
    const exp = r.by('experience-min');
    assert.equal(exp?.status, 'Missing');
    assert.match(exp?.reason ?? '', /about 3 months/);
    assert.match(exp?.reason ?? '', /projects are not counted as work experience/);
  });

  it('education requirements: degree and discipline, wrong level, wrong batch', () => {
    const ok = check(opportunity({ mandatorySkills: ['JavaScript'], eligibilityCriteria: ['B.E. / B.Tech in Computer Science or related discipline.'] }));
    assert.equal(ok.by('education-1')?.status, 'Met');
    assert.equal(ok.overall, 'eligible');

    const mba = check(opportunity({ mandatorySkills: ['JavaScript'], eligibilityCriteria: ['MBA from a recognised university is mandatory.'] }));
    assert.equal(mba.by('education-1')?.status, 'Missing');
    assert.equal(mba.overall, 'eligible', 'education is reported separately from the skill match');

    const batch = check(liveListing('Graduate Trainee', 'Only 2025 batch B.Tech graduates can apply. Must know JavaScript.'));
    const edu = batch.requirements.find((x) => x.category === 'education');
    assert.equal(edu?.status, 'Missing');
    assert.match(edu?.reason ?? '', /2027/);
  });

  it('either/or skills ("Java or Python") are satisfied by any one of them', () => {
    const r = check(liveListing('Software Engineer Intern', 'Internship for B.Tech/B.E students (2026/2027 batch). Good knowledge of Java or Python. Freshers can apply.'));
    assert.equal(r.overall, 'eligible');
    const req = r.requirements.find((x) => x.requirement === 'Java or Python');
    assert.equal(req?.status, 'Met');
    const none = check(liveListing('Frontend Intern', 'Must know Angular or Vue.js.'));
    assert.equal(none.overall, 'not_eligible');
    assert.deepEqual(none.missingMandatory, ['Angular or Vue.js']);
  });

  it('a degree name is not a discipline, and a named branch must match', () => {
    const any = check(opportunity({ mandatorySkills: ['Python'], eligibilityCriteria: ['Bachelor degree in Engineering, Mathematics, Statistics, or Commerce.'] }));
    assert.equal(any.by('education-1')?.status, 'Met');
    const mech = check(opportunity({ mandatorySkills: ['Python'], eligibilityCriteria: ['Bachelor of Engineering in Mechanical Engineering.'] }));
    assert.equal(mech.by('education-1')?.status, 'Missing');
  });

  it('a criterion a resume cannot prove stays Unclear and does not change the skill match', () => {
    const opp = opportunity({ mandatorySkills: ['JavaScript'], eligibilityCriteria: ['Availability for a 6-month structured internship program.'] });
    const before = check(opp);
    assert.equal(before.by('criterion-1')?.status, 'Unclear');
    assert.equal(before.overall, 'eligible');
  });

  it('unreadable resume text never becomes Eligible or Not Eligible', () => {
    const parsed = parseResumeText('Rahul', { now: NOW });
    const r = check(opportunity({ mandatorySkills: ['Python'] }), 'Rahul', parsed);
    assert.equal(r.by('skill-python')?.status, 'Unclear');
    assert.equal(r.overall, 'needs_clarification');
  });

  it('every decision is traceable and uses no invented percentages', () => {
    const r = check(SAMPLE_OPPORTUNITIES[0]);
    for (const req of r.requirements) {
      assert.ok(req.reason.length > 0);
      assert.ok(req.listingEvidence, `${req.id} keeps its listing text`);
      assert.ok(req.status !== 'Met' || (req.evidenceItems?.length ?? 0) > 0, `${req.id} found without evidence`);
      assert.doesNotMatch(req.reason, /\d+\s?%|confidence/i);
    }
    assert.ok(isCurrentEligibility(r.requirements));
  });

  it('sample listings: the fictional student against the built-in Junior Frontend Engineer listing', () => {
    const r = check(SAMPLE_OPPORTUNITIES.find((o) => o.id === 'opp-frontend-intern')!);
    assert.equal(r.overall, 'eligible', '4 of 5 required skills is exactly 80%');
    assert.deepEqual(r.missingMandatory, ['TypeScript']);
    assert.equal(r.requirements.find((x) => x.category === 'education')?.status, 'Met');
  });

  it('clarifications from older checks are carried over, never discarded', () => {
    const opp = opportunity({ mandatorySkills: ['JavaScript', 'TypeScript'], eligibilityCriteria: ['Availability for a 6-month structured internship program.'] });
    const now = check(opp).requirements;
    const oldRequirements = [
      { id: 'mandatory-typescript', kind: 'mandatory' as const, requirement: 'TypeScript', status: 'Unclear' as const, evidence: '', reason: '', blocking: true },
      { id: 'criterion-3-availability-for-a-6-month-structured-internsh', kind: 'criterion' as const, requirement: 'Availability for a 6-month structured internship program.', status: 'Unclear' as const, evidence: '', reason: '', blocking: false },
      { id: 'mandatory-figma', kind: 'mandatory' as const, requirement: 'Figma', status: 'Unclear' as const, evidence: '', reason: '', blocking: true },
    ];
    const carried = carryOverClarifications(
      {
        'mandatory-typescript': 'Learning it in a course.',
        'criterion-3-availability-for-a-6-month-structured-internsh': 'Available from January.',
        'mandatory-figma': 'Used it in college.',
        'earlier:old-note': 'Kept from before.',
        '': '',
      },
      oldRequirements,
      now
    );
    // Renamed and still Unclear → moved to the new id and applied.
    assert.equal(carried['criterion-1'], 'Available from January.');
    // TypeScript is now assessed as Missing → kept as an earlier note, not applied.
    assert.equal(carried['earlier:mandatory-typescript'], 'TypeScript: Learning it in a course.');
    // No longer listed → kept as an earlier note.
    assert.equal(carried['earlier:mandatory-figma'], 'Figma: Used it in college.');
    assert.equal(carried['earlier:old-note'], 'Kept from before.');
    assert.equal(Object.keys(carried).length, 4, 'every non-empty note survives');
    const result = summarise(now, carried);
    assert.equal(result.overall, 'not_eligible', 'earlier notes never override evidence (TypeScript is missing)');
  });

  it('older stored results are recognised so they can be re-checked', () => {
    assert.equal(isCurrentEligibility([{ id: 'mandatory-react', kind: 'mandatory', requirement: 'React', status: 'Met', evidence: '', reason: '', blocking: true }]), false);
  });
});

describe('repository hygiene', () => {
  it('the sample resume is only a test fixture (not hard-coded in the application)', () => {
    const root = fileURLToPath(new URL('../src', import.meta.url));
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else files.push(path);
      }
    };
    walk(root);
    for (const file of files) {
      const body = readFileSync(file, 'utf8');
      assert.doesNotMatch(body, /Northview|BrightByte|Green Valley|aarav\.sharma|98765 43210|TaskFlow|CampusConnect/, file);
    }
  });
});
