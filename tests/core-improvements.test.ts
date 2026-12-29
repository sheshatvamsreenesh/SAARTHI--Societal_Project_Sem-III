import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ELIGIBILITY_ENGINE_VERSION, requiredSkillMatch, summarise } from '../src/lib/eligibility/engine';
import { youtubeSearchUrl } from '../src/lib/learning/youtube';
import { ASSESSMENT_MODULE_SKILLS, assessmentModuleFor } from '../src/lib/opportunities/catalog';
import { parseResumeText } from '../src/lib/resume/parse';
import { SAMPLE_OPPORTUNITIES } from '../src/data/demoData';
import type { RequirementCheck } from '../src/types/saarthi';

const checks = (met: number, missing: number, unclear = 0): RequirementCheck[] =>
  [...Array(met).fill('Met'), ...Array(missing).fill('Missing'), ...Array(unclear).fill('Unclear')].map((status, i) => ({
    id: `skill-${i}`, kind: 'mandatory', requirement: `Skill ${i}`, status, evidence: '', reason: '', blocking: status !== 'Met',
    engineVersion: ELIGIBILITY_ENGINE_VERSION, level: 'mandatory', category: 'skill',
  }));

describe('80% eligibility rule', () => {
  for (const [met, missing, percent, eligible] of [[10, 0, 100, true], [8, 2, 80, true], [7, 3, 70, false], [4, 1, 80, true], [3, 1, 75, false], [15, 4, 78, false], [0, 5, 0, false]] as const) {
    it(`${met} of ${met + missing} → ${eligible ? 'Eligible' : 'Not Eligible'}`, () => {
      const match = requiredSkillMatch(checks(met, missing));
      assert.equal(match.percent, percent);
      assert.equal(match.eligible, eligible);
      assert.equal(match.missing.length, missing);
      assert.equal(summarise(checks(met, missing), {}).overall, eligible ? 'eligible' : 'not_eligible');
    });
  }
  it('unclear skills do not count, and a clarification cannot raise the result', () => {
    const list = checks(7, 0, 3);
    assert.equal(summarise(list, { 'skill-7': 'I know it', 'skill-8': 'I know it', 'skill-9': 'I know it' }).overall, 'not_eligible');
  });
  it('preferred skills are ignored', () => {
    const preferred = checks(0, 5).map((r) => ({ ...r, id: `p-${r.id}`, kind: 'preferred' as const, level: 'preferred' as const, blocking: false }));
    assert.equal(requiredSkillMatch([...checks(4, 1), ...preferred]).percent, 80);
  });
  it('no required skills → never eligible', () => {
    assert.deepEqual(requiredSkillMatch([]), { matched: [], missing: [], total: 0, percent: null, eligible: false });
    assert.notEqual(summarise([], {}).overall, 'not_eligible');
  });
});

describe('role-specific assessments', () => {
  const cases: [string, string, string[], string][] = [
    ['Data Intern', 'Data Science and AI', ['Python', 'SQL', 'Excel'], 'assess-data-core'],
    ['Python Developer Intern', 'Software Development', ['Python', 'SQL', 'Git'], 'assess-backend-core'],
    ['Software Engineer', 'Software Development', ['React', 'TypeScript', 'JavaScript'], 'assess-frontend-core'],
    ['Marketing Analytics Intern', 'Marketing', ['Python', 'SQL', 'Analytics'], 'assess-marketing-core'],
    ['HR Executive', 'Software Development', ['Communication'], 'assess-business-core'],
    ['Talent Acquisition Intern', 'Other Opportunities', [], 'assess-business-core'],
    ['Business Development Executive', 'Business and Management', ['Communication'], 'assess-business-core'],
    ['Accounts Assistant', 'Finance', ['Excel', 'Financial Accounting'], 'assess-finance-core'],
    ['UI/UX Designer', 'UI/UX Design', ['Figma'], 'assess-uiux-core'],
    ['Civil Engineer', 'Engineering', ['AutoCAD'], ''],
  ];
  for (const [title, category, skills, expected] of cases) {
    it(`${title} → ${expected || 'no unrelated assessment'}`, () => assert.equal(assessmentModuleFor(title, category, skills), expected));
  }
  it('non-technical titles never receive a technical module, whatever the skills', () => {
    for (const title of ['Marketing Executive', 'Sales Associate', 'HR Intern', 'Finance Trainee', 'Operations Coordinator']) {
      const module = assessmentModuleFor(title, 'Software Development', ['Python', 'SQL', 'React', 'Git']);
      assert.equal(ASSESSMENT_MODULE_SKILLS[module]?.technical, false, title);
    }
  });
  it('sample listings keep the module they already had', () => {
    for (const o of SAMPLE_OPPORTUNITIES) assert.equal(assessmentModuleFor(o.title, o.category, o.mandatorySkills), o.assessmentModuleId, o.title);
  });
});

describe('resume parsing fixes', () => {
  const text = 'Meera Shah\nmeera@students.example\n+91 90000 11111\nEducation\nB.Tech in Computer Science\nFictional Institute, 2023 - 2027\nTechnical Skills\nPython, SQL, Socket.io';
  it('keeps the name when a lowercase email follows', () => {
    const p = parseResumeText(text);
    assert.equal(p.candidateName, 'Meera Shah');
    assert.equal(p.email, 'meera@students.example');
  });
  it('a degree or tool is not a portfolio website, and a real one still is', () => {
    assert.equal(parseResumeText(text).portfolioUrl ?? '', '');
    assert.equal(parseResumeText(text.replace('B.Tech', 'M.Tech')).portfolioUrl ?? '', '');
    assert.equal(parseResumeText(text.replace('+91', 'meerashah.dev\n+91')).portfolioUrl, 'meerashah.dev');
  });
});

it('YouTube links are searches, never invented videos', () => {
  assert.equal(youtubeSearchUrl('HTML & CSS'), 'https://www.youtube.com/results?search_query=HTML%20%26%20CSS%20tutorial%20for%20beginners');
});
