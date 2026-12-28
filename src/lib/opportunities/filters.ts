import type { Opportunity } from '../../types/saarthi';
import { alternativeSkills, canonicalSkill } from '../skills/taxonomy';
import { parseExperienceRequirement } from './requirements';

/**
 * Normalised values used only for filtering and searching. Listings keep
 * showing the location and skill names exactly as the employer wrote them.
 */
const CITY_ALIASES: Record<string, string> = {
  bangalore: 'Bengaluru', bengaluru: 'Bengaluru', bengalooru: 'Bengaluru', 'bangalore urban': 'Bengaluru', 'bengaluru urban': 'Bengaluru',
  bombay: 'Mumbai', madras: 'Chennai', calcutta: 'Kolkata', poona: 'Pune', gurgaon: 'Gurugram', 'new delhi': 'Delhi', 'delhi ncr': 'Delhi',
  trivandrum: 'Thiruvananthapuram', cochin: 'Kochi', mysore: 'Mysuru', mangalore: 'Mangaluru', vizag: 'Visakhapatnam', baroda: 'Vadodara',
  pondicherry: 'Puducherry', 'work from home': 'Remote', wfh: 'Remote',
};

const REGIONS = new Set([
  'india', 'andhra pradesh', 'arunachal pradesh', 'assam', 'bihar', 'chhattisgarh', 'goa', 'gujarat', 'haryana', 'himachal pradesh', 'jharkhand',
  'karnataka', 'kerala', 'madhya pradesh', 'maharashtra', 'manipur', 'meghalaya', 'mizoram', 'nagaland', 'odisha', 'punjab', 'rajasthan', 'sikkim',
  'tamil nadu', 'telangana', 'tripura', 'uttar pradesh', 'uttarakhand', 'west bengal',
]);

const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

export function canonicalPlace(place: string): string {
  const key = place.trim().replace(/\s+/g, ' ').toLowerCase();
  return CITY_ALIASES[key] ?? (key === place.trim() ? titleCase(key) : place.trim().replace(/\s+/g, ' '));
}

/** "Bangalore, Karnataka, India" → ["Bengaluru"]; "Pune / Mumbai" → ["Pune", "Mumbai"]. */
export function locationKeys(location: string): string[] {
  const parts = location
    .replace(/\(([^)]*)\)/g, ', $1')
    .split(/\s*[,/|;•]\s*|\s+(?:or|and|&)\s+|\s+-\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);
  const cities = parts.filter((p) => !REGIONS.has(p.toLowerCase()));
  const keys = (cities.length ? cities : parts.slice(0, 1)).map(canonicalPlace);
  return Array.from(new Set(keys));
}

/** Canonical names of a listing's skills ("Scikit-learn" → "Scikit-Learn", "Java or Python" → both). */
export function skillKeys(o: Pick<Opportunity, 'mandatorySkills' | 'preferredSkills'>): string[] {
  const all = [...o.mandatorySkills, ...o.preferredSkills].flatMap((s) => alternativeSkills(s) ?? [s]);
  return Array.from(new Set(all.map(canonicalSkill)));
}

export type ExperienceLevel = 'entry' | 'junior' | 'mid' | 'senior' | 'any';

export const EXPERIENCE_LEVELS: { id: ExperienceLevel; label: string }[] = [
  { id: 'entry', label: 'Fresher / Entry level (0–1 years)' },
  { id: 'junior', label: '1–3 years' },
  { id: 'mid', label: '3–7 years' },
  { id: 'senior', label: '7+ years' },
  { id: 'any', label: 'Any experience' },
];

const SENIOR_TITLE = /\b(?:senior|sr\.?|lead|principal|architect|head|director|vice president|vp|manager)\b/i;
const NOT_A_REQUIREMENT = /\b(?:our|we have|company has|founded|established|legacy|over the (?:past|last))\b/i;

/** Lowest number of years a listing asks for; null when it does not say. */
export function minimumExperienceYears(o: Opportunity): number | null {
  if (typeof o.minExperienceYears === 'number') return o.minExperienceYears;
  const sentences = [o.title, ...o.eligibilityCriteria, ...o.summary.split(/(?<=[.!?])\s+|\n+/)];
  const months = sentences
    .filter((s) => !NOT_A_REQUIREMENT.test(s))
    .map(parseExperienceRequirement)
    .filter((m): m is number => m !== null);
  return months.length ? Math.max(...months) / 12 : null;
}

/** Listings that state no experience count as entry level unless the title is a senior one. */
export function matchesExperience(o: Opportunity, level: ExperienceLevel): boolean {
  if (level === 'any') return true;
  const stated = minimumExperienceYears(o);
  const years = stated ?? (o.type !== 'Internship' && SENIOR_TITLE.test(o.title) ? 5 : 0);
  if (level === 'entry') return years <= 1;
  if (level === 'junior') return years >= 1 && years < 3;
  if (level === 'mid') return years >= 3 && years < 7;
  return years >= 7;
}

/** Free-text search over a listing, also under its canonical location and skill names. */
export function matchesSearch(o: Opportunity, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    o.source === 'jooble' || o.source === 'company' ? o.summary : '',
    o.title, o.company, o.category, o.location, ...locationKeys(o.location), ...o.mandatorySkills, ...o.preferredSkills, ...skillKeys(o),
  ].join(' ').toLowerCase();
  return [q, canonicalPlace(q).toLowerCase(), canonicalSkill(q).toLowerCase()].some((term) => haystack.includes(term));
}
