import type { Opportunity } from '../../types/saarthi';

/**
 * Safe Apply: basic, transparent trust checks for an opportunity.
 * These are indicators only. SAARTHI never guarantees that a listing is
 * genuine or safe.
 */
export type SafeApplySeverity = 'high' | 'medium' | 'info';

export interface SafeApplyFact {
  label: string;
  detail: string;
}

export interface SafeApplyWarning {
  severity: SafeApplySeverity;
  label: string;
  detail: string;
}

export interface SafeApplyReport {
  facts: SafeApplyFact[];
  warnings: SafeApplyWarning[];
  domain: string | null;
  domainCheck: 'company-domain' | 'job-board' | 'mismatch' | 'unknown';
}

export const CYBERCRIME_RESOURCES = [
  { label: 'National Cyber Crime Reporting Portal', detail: 'Report online job fraud', url: 'https://cybercrime.gov.in' },
  { label: 'Cyber fraud helpline 1930', detail: 'Call immediately if money was lost', url: 'tel:1930' },
];

const JOB_BOARDS: Record<string, string> = {
  'jooble.org': 'Jooble',
  'naukri.com': 'Naukri',
  'linkedin.com': 'LinkedIn',
  'indeed.com': 'Indeed',
  'foundit.in': 'foundit',
  'internshala.com': 'Internshala',
  'shine.com': 'Shine',
  'timesjobs.com': 'TimesJobs',
  'glassdoor.co.in': 'Glassdoor',
  'glassdoor.com': 'Glassdoor',
  'apna.co': 'apna',
  'workindia.in': 'WorkIndia',
  'freshersworld.com': 'Freshersworld',
  'ncs.gov.in': 'National Career Service (Govt. of India)',
};

const GENERIC_WORDS = new Set([
  'private', 'limited', 'pvt', 'ltd', 'llp', 'inc', 'technologies', 'technology', 'tech', 'solutions', 'india',
  'services', 'software', 'global', 'consulting', 'consultants', 'group', 'company', 'labs', 'systems', 'digital',
  'infotech', 'analytics', 'the', 'and', 'enterprises', 'industries', 'international', 'not', 'disclosed',
]);

const CHECKS: { severity: SafeApplySeverity; label: string; pattern: RegExp; detail: string }[] = [
  {
    severity: 'high',
    label: 'Mentions a fee or deposit',
    pattern: /registration fee|security deposit|processing fee|training fee|application fee|refundable (?:fee|deposit)|pay (?:rs\.?|₹|inr)\s?\d|payment of (?:rs\.?|₹|inr)|kit fee|joining fee/i,
    detail: 'Genuine employers do not charge candidates to apply or join. Do not pay any fee.',
  },
  {
    severity: 'high',
    label: 'Asks for sensitive personal or financial information',
    pattern: /aadhaar|aadhar|pan card|bank account (?:number|details)|\botp\b|\bcvv\b|upi pin|debit card|credit card|net ?banking password/i,
    detail: 'Never share Aadhaar, PAN, bank details, OTPs or card details before a verified offer.',
  },
  {
    severity: 'medium',
    label: 'Uses personal email or chat apps for contact',
    pattern: /@(?:gmail|yahoo|outlook|hotmail|rediffmail)\.|whats ?app|telegram/i,
    detail: 'Recruiters usually use an official company email domain. Verify the contact before replying.',
  },
  {
    severity: 'medium',
    label: 'Unrealistic promises',
    pattern: /guaranteed (?:job|placement|income)|100% (?:placement|job)|no interview|earn (?:rs\.?|₹)\s?\d[\d,]*\s*(?:per day|daily)|work from home and earn/i,
    detail: 'Guaranteed jobs or very high pay for little work are common signs of fraud.',
  },
];

function hostOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

export function safeApplyReport(opportunity: Opportunity): SafeApplyReport {
  const facts: SafeApplyFact[] = [];
  const warnings: SafeApplyWarning[] = [];

  if (opportunity.source === 'company' && opportunity.isDemo) {
    facts.push({ label: 'Demo company', detail: `${opportunity.company} is an invented company used to demonstrate SAARTHI. It is not a real or verified employer.` });
    warnings.push({ severity: 'info', label: 'Not a real vacancy', detail: 'No job is offered through this listing. Use it only to try the application steps.' });
    return { facts, warnings, domain: null, domainCheck: 'unknown' };
  }

  if (opportunity.source === 'company') {
    facts.push({ label: 'Posted on SAARTHI', detail: `Posted by ${opportunity.company}, a company manually approved by SAARTHI before it could publish.` });
    facts.push({ label: 'Apply through SAARTHI', detail: 'After you press Submit Application, the employer sees your contact details, resume details, eligibility result and assessment score for this role only. SAARTHI never asks for payment to apply.' });
    return { facts, warnings, domain: null, domainCheck: 'unknown' };
  }

  if (opportunity.source !== 'jooble') {
    facts.push({ label: 'Sample listing', detail: 'This is a SAARTHI demonstration listing, not a real vacancy.' });
    return { facts, warnings, domain: null, domainCheck: 'unknown' };
  }

  facts.push({ label: 'Listing provider', detail: 'Jooble India job search' });
  if (opportunity.sourceName) facts.push({ label: 'Original source', detail: opportunity.sourceName });

  const domain = hostOf(opportunity.originalUrl);
  let domainCheck: SafeApplyReport['domainCheck'] = 'unknown';
  if (!domain) {
    warnings.push({ severity: 'medium', label: 'No original listing link', detail: 'The listing did not include a valid application link.' });
  } else {
    facts.push({ label: 'Application link domain', detail: domain });
    const board = Object.keys(JOB_BOARDS).find((d) => domain === d || domain.endsWith(`.${d}`));
    const tokens = opportunity.company
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4 && !GENERIC_WORDS.has(t));
    if (board) {
      domainCheck = 'job-board';
      facts.push({ label: 'Hosted on a job board', detail: `${JOB_BOARDS[board]}. Confirm the role on the company's official careers page.` });
    } else if (tokens.some((t) => domain.includes(t))) {
      domainCheck = 'company-domain';
      facts.push({ label: 'Domain matches company name', detail: `${domain} contains the company name. This is a positive sign, not proof.` });
    } else if (tokens.length) {
      domainCheck = 'mismatch';
      warnings.push({
        severity: 'medium',
        label: 'Link domain does not match the company name',
        detail: `${domain} does not appear to belong to ${opportunity.company}. Verify through the company's official website.`,
      });
    }
  }

  if (opportunity.company === 'Company not disclosed') {
    warnings.push({ severity: 'medium', label: 'Company not disclosed', detail: 'The listing does not name the employer.' });
  }

  const text = `${opportunity.title}\n${opportunity.summary}\n${opportunity.company}`;
  for (const check of CHECKS) {
    if (check.pattern.test(text)) warnings.push({ severity: check.severity, label: check.label, detail: check.detail });
  }

  return { facts, warnings, domain, domainCheck };
}
