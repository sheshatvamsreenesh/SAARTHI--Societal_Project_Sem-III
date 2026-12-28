import type { Opportunity, OpportunityType, WorkMode } from '../../types/saarthi';
import { assessmentModuleFor, detectCategory } from '../opportunities/catalog';
import type { PublicCompanyOpportunity } from './types';

const ACCENTS = ['#0788F9', '#0F766E', '#7C3AED', '#B45309', '#BE123C', '#1D4ED8'];

export function companyInitials(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'CO';
  return (words.length === 1 ? words[0].slice(0, 2) : `${words[0][0]}${words[1][0]}`).toUpperCase();
}

function accentFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return ACCENTS[hash % ACCENTS.length];
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

const TYPES: OpportunityType[] = ['Internship', 'Full-Time', 'Graduate Trainee', 'Apprenticeship'];
const MODES: WorkMode[] = ['Remote', 'Hybrid', 'On-Site', 'Not Specified'];

/**
 * Maps a published company opportunity to the student-facing Opportunity shape.
 * Qualification and experience become eligibility criteria so the existing
 * SAARTHI eligibility engine checks them like any other listing.
 */
export function companyOpportunityToOpportunity(row: PublicCompanyOpportunity): Opportunity {
  const category = row.category && row.category !== 'Other Opportunities' ? row.category : detectCategory(row.title, row.description);
  const criteria = [row.qualification, row.experience ? `Experience: ${row.experience}` : '']
    .map((c) => c.trim())
    .filter(Boolean);
  const deadline = formatDate(row.applicationDeadline);
  return {
    id: row.id,
    title: row.title,
    company: row.companyName,
    companyInitials: companyInitials(row.companyName),
    companySector: row.companyIndustry || 'Not specified',
    isDemo: row.isDemo === true,
    minExperienceYears: row.minExperienceYears ?? undefined,
    maxExperienceYears: row.maxExperienceYears ?? undefined,
    openings: row.openings ?? undefined,
    durationMonths: row.durationMonths ?? undefined,
    companyAccent: accentFor(row.companyName),
    type: (TYPES as string[]).includes(row.employmentType) ? (row.employmentType as OpportunityType) : 'Full-Time',
    category,
    location: row.location || 'Not specified',
    workMode: (MODES as string[]).includes(row.workMode) ? (row.workMode as WorkMode) : 'Not Specified',
    tabGroup: 'recent',
    postedLabel: row.publishedAt ? `Posted ${formatDate(row.publishedAt)}` : 'Posted on SAARTHI',
    deadlineLabel: deadline ? `Apply by ${deadline}` : 'Open until filled',
    stipendOrCtc: row.stipendOrCtc || 'Not disclosed',
    summary: row.description || 'The employer has not added a description yet.',
    responsibilities: [],
    mandatorySkills: row.mandatorySkills ?? [],
    preferredSkills: row.preferredSkills ?? [],
    eligibilityCriteria: criteria,
    applicationInstructions: [
      'Check your resume against this role, then take the skill assessment if it is open to you.',
      'Press Submit Application and confirm what is shared. Nothing is sent to the employer before that.',
    ],
    assessmentModuleId: assessmentModuleFor(row.title, category),
    source: 'company',
    sourceName: row.companyName,
    originalUrl: row.companyWebsite || undefined,
    postedAt: row.publishedAt ?? undefined,
  };
}
