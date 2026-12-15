import assert from 'node:assert/strict';
import { test } from 'node:test';
import { domainsMatch, isPlausibleDomain, isPublicEmailDomain, normalizeDomain } from '../src/lib/hr/domain';
import { classifySkillEvidence, compareCandidates } from '../src/lib/hr/evidence';
import { companyOpportunityToOpportunity } from '../src/lib/hr/opportunity';
import { isCompanyOpportunityId } from '../src/lib/opportunities/catalog';
import { isHrPortalPath, safeNextPath } from '../src/lib/auth/redirects';

test('normalizeDomain strips scheme, www, user, port and path', () => {
  assert.equal(normalizeDomain('https://www.Acme.co.in/careers?x=1'), 'acme.co.in');
  assert.equal(normalizeDomain('hr.team@Acme.com'), 'acme.com');
  assert.equal(normalizeDomain('acme.com:8080'), 'acme.com');
  assert.equal(normalizeDomain(''), '');
});

test('public email providers are rejected for HR', () => {
  for (const d of ['gmail.com', 'yahoo.co.in', 'outlook.com', 'hotmail.com', 'icloud.com', 'rediffmail.com']) {
    assert.equal(isPublicEmailDomain(d), true, d);
  }
  assert.equal(isPublicEmailDomain(normalizeDomain('someone@GMAIL.com')), true);
  assert.equal(isPublicEmailDomain('acme.com'), false);
});

test('domain match: equal or subdomain either way; mismatch otherwise', () => {
  assert.equal(domainsMatch('acme.com', 'acme.com'), true);
  assert.equal(domainsMatch('in.acme.com', 'acme.com'), true);
  assert.equal(domainsMatch('acme.com', 'careers.acme.com'), true);
  assert.equal(domainsMatch('acme.com', 'notacme.com'), false);
  assert.equal(domainsMatch('acme-corp.com', 'acme.com'), false);
  assert.equal(domainsMatch('', 'acme.com'), false);
  assert.equal(isPlausibleDomain('acme.com'), true);
  assert.equal(isPlausibleDomain('localhost'), false);
});

test('company opportunities map to labelled student listings without inventing data', () => {
  const opp = companyOpportunityToOpportunity({
    id: 'co-0123456789abcdef0123456789abcdef', title: 'Backend Developer Intern', description: 'Build APIs with Python and SQL.',
    category: 'Software Development', mandatorySkills: ['Python', 'SQL'], preferredSkills: ['Docker'], experience: '',
    qualification: 'B.Tech in Computer Science', location: 'Pune', workMode: 'Hybrid', employmentType: 'Internship',
    stipendOrCtc: '', applicationDeadline: null, publishedAt: '2026-12-01T00:00:00Z', companyName: 'Acme Example',
    companyWebsite: 'https://acme.example', companyIndustry: 'Software',
  });
  assert.equal(opp.source, 'company');
  assert.equal(opp.company, 'Acme Example');
  assert.deepEqual(opp.mandatorySkills, ['Python', 'SQL']);
  assert.deepEqual(opp.eligibilityCriteria, ['B.Tech in Computer Science']);
  assert.equal(opp.stipendOrCtc, 'Not disclosed');
  assert.equal(opp.deadlineLabel, 'Open until filled');
  assert.equal(opp.assessmentModuleId, 'assess-backend-core');
  assert.equal(isCompanyOpportunityId(opp.id), true);
  assert.equal(isCompanyOpportunityId('jooble-123'), false);
  assert.equal(isCompanyOpportunityId('opp-frontend-intern'), false);
});

test('skill evidence keeps claimed, project-supported and assessed skills separate', () => {
  const evidence = classifySkillEvidence(
    ['Python', 'SQL', 'Docker', 'Java'],
    {
      skills: [{ skill: 'Python', evidence: 'Skills: Python, SQL' }, { skill: 'SQL', evidence: 'Skills: Python, SQL' }],
      projects: ['Built a REST API in Python with PostgreSQL'],
      experience: [],
    },
    [{ skillResults: { Python: { correct: 2, total: 2, answered: 2 }, SQL: { correct: 1, total: 2, answered: 2 }, Java: { correct: 0, total: 1, answered: 0 } } }]
  );
  const by = Object.fromEntries(evidence.map((e) => [e.skill, e]));
  assert.ok(by.Python.claimed && by.Python.supported);
  assert.equal(by.Python.demonstrated?.level, 'Demonstrated');
  assert.ok(by.SQL.claimed);
  assert.equal(by.SQL.supported, null, 'PostgreSQL must not count as SQL project evidence');
  assert.equal(by.SQL.demonstrated?.level, 'Needs Improvement');
  assert.equal(by.Docker.claimed, null);
  assert.equal(by.Docker.demonstrated, null);
  assert.equal(by.Java.demonstrated, null, 'unanswered assessment skills are "not assessed", not failed');
});

test('candidate order is transparent: eligibility, then assessment score, then newest', () => {
  const rows = [
    { id: 'a', eligibilityOverall: null, assessmentPercentage: 100, appliedAt: '2026-12-05' },
    { id: 'b', eligibilityOverall: 'partially_eligible', assessmentPercentage: 90, appliedAt: '2026-12-01' },
    { id: 'c', eligibilityOverall: 'eligible', assessmentPercentage: null, appliedAt: '2026-12-02' },
    { id: 'd', eligibilityOverall: 'eligible', assessmentPercentage: 60, appliedAt: '2026-12-01' },
  ];
  assert.deepEqual(rows.sort(compareCandidates).map((r) => r.id), ['d', 'c', 'b', 'a']);
});

test('HR routes: portal pages need a session; next= stays same-site', () => {
  assert.equal(isHrPortalPath('/hr/dashboard/'), true);
  assert.equal(isHrPortalPath('/hr/candidates/abc/'), true);
  assert.equal(isHrPortalPath('/hr/admin/'), true);
  assert.equal(isHrPortalPath('/hr/login/'), false);
  assert.equal(isHrPortalPath('/hr/register'), false);
  assert.equal(isHrPortalPath('/hr/verification-pending/'), false);
  assert.equal(isHrPortalPath('/hrx'), false);
  assert.equal(isHrPortalPath('/dashboard'), false);
  assert.equal(safeNextPath('/hr/verification-pending/'), '/hr/verification-pending/');
  assert.equal(safeNextPath('//evil.example/hr'), '/dashboard/');
  assert.equal(safeNextPath('https://evil.example/hr'), '/dashboard/');
  assert.equal(safeNextPath('/dashboard/resume'), '/dashboard/resume');
});
