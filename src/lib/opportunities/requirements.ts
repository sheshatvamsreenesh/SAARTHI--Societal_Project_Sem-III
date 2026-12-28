import type { EducationLevel, Opportunity, RequirementLevel } from '../../types/saarthi';
import { alternativeSkills, canonicalSkill, findSkillMentionsAt } from '../skills/taxonomy';

/**
 * Extracts requirements from job listing text without inventing any.
 *
 * - Skills come only from the listing description, never from the job title.
 * - Each requirement is classified from the listing's own wording:
 *   Mandatory ("required", "must", "strong knowledge of" …), Preferred
 *   ("preferred", "nice to have", "is a plus" …) or Unclear (mentioned, e.g.
 *   in a responsibility, without saying whether it is required).
 * - The listing sentence is kept as evidence for every requirement.
 */

export type ListingRequirementCategory = 'skill' | 'education' | 'experience' | 'certification' | 'other';

export interface EducationRequirement {
  /** Qualification levels that satisfy the requirement. */
  levels: EducationLevel[];
  /** Specific degrees named (normalised tokens such as "be", "btech", "mca"). Empty = any degree at that level. */
  degrees: string[];
  disciplines: string[];
  /** "or related / equivalent" wording: a different discipline is not a clear mismatch. */
  allowsRelated: boolean;
  /** Graduation years (batches) named by the listing. */
  batchYears: number[];
  /** The listing asks for a completed degree. */
  requiresCompleted: boolean;
  /** Year of study named by the listing ("final-year students"). */
  studyYear?: { preFinal: boolean; final: boolean; graduates: boolean };
}

export interface ListingRequirement {
  id: string;
  category: ListingRequirementCategory;
  level: RequirementLevel;
  requirement: string;
  skill?: string;
  /** Either/or skills ("Java or Python"): any one of them satisfies the requirement. */
  alternatives?: string[];
  education?: EducationRequirement;
  minMonths?: number;
  certification?: string;
  /** Listing text the requirement was taken from. */
  evidence: string;
  /** Why it was classified this way. */
  reason: string;
}

const PREFERRED_CUE =
  /\b(preferred|preferably|preference|nice[\s-]to[\s-]have|good[\s-]to[\s-]have|(?:is|are|would\s+be|will\s+be)\s+(?:an?\s+)?(?:added\s+)?(?:plus|bonus|advantage|advantageous)|a\s+plus|added\s+advantage|an\s+advantage|bonus|desirable|desired|optional|ideally|not\s+mandatory)\b/i;
const TRAILING_PREFERRED =
  /(?:(?:is|are|would\s+be|will\s+be)\s+(?:an?\s+)?(?:added\s+)?(?:plus|bonus|advantage|advantageous|desirable|preferred)|\bpreferred|(?:nice|good)\s+to\s+have|\ba\s+plus|added\s+advantage)\s*[.!]?\s*$/i;
const STRONG_MANDATORY = /\b(required|requirements?|must|mandatory|essential|necessary|compulsory|need\s+to|needs\s+to|only\s+candidates)\b/i;
const MANDATORY_CUE =
  /\b(required|requirements?|must|mandatory|essential|necessary|compulsory|need(?:s)?\s+to\s+(?:have|know|be)|should\s+(?:have|know|be)|proficien(?:t|cy)|strong\s+(?:knowledge|understanding|command|skills?|grasp|foundation|background|in)|hands[\s-]on|(?:good|solid|working|sound|basic|thorough|in-depth|clear)\s+(?:knowledge|understanding|grasp|command)|knowledge\s+of|familiar(?:ity)?\s+with|experience\s+(?:in|with|of|using)|expertise\s+in|well[\s-]versed|qualifications?|eligibility|eligible|skills?\s*(?:required|needed)?\s*:|we\s+are\s+looking\s+for|you\s+(?:have|bring|know|should)|candidates?\s+(?:with|should|must|having|who)|can\s+apply|open\s+to)\b/i;

const MODE_HEADINGS: { pattern: RegExp; mode: RequirementLevel | null }[] = [
  { pattern: /^(?:nice|good)[\s-]to[\s-]have|^preferred(?:\s+(?:skills|qualifications))?|^bonus(?:\s+points)?|^desirable|^plus\s+points/i, mode: 'preferred' },
  { pattern: /^(?:requirements?|must[\s-]have|qualifications?|eligibility(?:\s+criteria)?|skills?(?:\s+required)?|required\s+skills|key\s+skills|who\s+can\s+apply|what\s+we(?:'re|\s+are)\s+looking\s+for|what\s+you\s+(?:need|bring)|technical\s+skills|desired\s+profile|candidate\s+profile)\s*:/i, mode: 'mandatory' },
  { pattern: /^(?:responsibilities|roles?\s*(?:&|and)\s*responsibilities|what\s+you(?:'ll|\s+will)\s+do|job\s+description|about\s+(?:the|us|company)|perks|benefits|what\s+we\s+offer)\s*:/i, mode: null },
];

const DEGREE_TOKENS: { token: string; pattern: RegExp; level: EducationLevel }[] = [
  { token: 'btech', pattern: /\bb\.?\s?tech\b|bachelor\s+of\s+technology/i, level: 'undergraduate' },
  { token: 'be', pattern: /\bb\.\s?e\b\.?|\bbe\b(?=\s*(?:\/|,|or|in|\())|bachelor\s+of\s+engineering/i, level: 'undergraduate' },
  { token: 'bca', pattern: /\bbca\b|bachelor\s+of\s+computer\s+applications?/i, level: 'undergraduate' },
  { token: 'bsc', pattern: /\bb\.?\s?sc\b|bachelor\s+of\s+science/i, level: 'undergraduate' },
  { token: 'bcom', pattern: /\bb\.?\s?com\b|bachelor\s+of\s+commerce/i, level: 'undergraduate' },
  { token: 'bba', pattern: /\bbba\b|bachelor\s+of\s+business\s+administration/i, level: 'undergraduate' },
  { token: 'ba', pattern: /\bb\.\s?a\b\.?|bachelor\s+of\s+arts/i, level: 'undergraduate' },
  { token: 'bdes', pattern: /\bb\.?\s?des\b|bachelor\s+of\s+design/i, level: 'undergraduate' },
  { token: 'mtech', pattern: /\bm\.?\s?tech\b|master\s+of\s+technology/i, level: 'postgraduate' },
  { token: 'me', pattern: /\bm\.\s?e\b\.?|master\s+of\s+engineering/i, level: 'postgraduate' },
  { token: 'mca', pattern: /\bmca\b|master\s+of\s+computer\s+applications?/i, level: 'postgraduate' },
  { token: 'msc', pattern: /\bm\.?\s?sc\b|master\s+of\s+science/i, level: 'postgraduate' },
  { token: 'mcom', pattern: /\bm\.?\s?com\b|master\s+of\s+commerce/i, level: 'postgraduate' },
  { token: 'mba', pattern: /\bmba\b|\bpgdm\b|master\s+of\s+business\s+administration/i, level: 'postgraduate' },
];

export const DISCIPLINES: { label: string; pattern: RegExp }[] = [
  { label: 'Computer Science', pattern: /computer\s+science|\bcse\b|\bcs\b|computer\s+engineering|computer\s+applications|\bbca\b|\bmca\b/i },
  { label: 'Information Technology', pattern: /information\s+technology|\bit\b(?!\s+(?:sector|industry|company|companies|services))/i },
  { label: 'Electronics', pattern: /electronics|\bece\b|\beee\b|electrical/i },
  { label: 'Engineering', pattern: /\bengineering\b|b\.?\s?tech|\bb\.\s?e\b|m\.?\s?tech/i },
  { label: 'Mechanical', pattern: /mechanical/i },
  { label: 'Civil', pattern: /\bcivil\b/i },
  { label: 'Mathematics', pattern: /mathematics|\bmaths?\b/i },
  { label: 'Statistics', pattern: /statistics/i },
  { label: 'Commerce', pattern: /commerce|b\.?\s?com|m\.?\s?com/i },
  { label: 'Management', pattern: /management|\bbba\b|\bmba\b|pgdm/i },
  { label: 'Economics', pattern: /economics/i },
  { label: 'Finance', pattern: /\bfinance\b|accounting|\bca\b|\bcfa\b/i },
  { label: 'Design', pattern: /\bdesign\b|\bb\.?\s?des\b|fine\s+arts/i },
];

const EDUCATION_MENTION =
  /\b(b\.?\s?tech|b\.\s?e\b|bca|mca|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|bba|mba|pgdm|m\.?\s?tech|bachelor(?:'s)?|master(?:'s)?|graduates?|graduation|undergraduate|post[\s-]?graduate|degree|diploma|12th|class\s+xii|higher\s+secondary|pass[\s-]?outs?|batch|(?:pre[\s-]?)?final[\s-]year)\b/i;
const EXPERIENCE_PATTERN =
  /(?:(?:minimum|min\.?|at\s+least|atleast)\s+)?(\d{1,2}(?:\.\d)?)\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*(\d{1,2})\s*)?\+?\s*(years?|yrs?|months?)\b(?:\s+of)?(?:\s+(?:relevant|professional|industry|work|hands[\s-]on|prior))*\s+(?:experience|exp\b)/i;
const EXPERIENCE_PATTERN_2 = /\bexperience\s*(?:of|:|-)?\s*(?:minimum|min\.?|at\s+least)?\s*(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}(?:\.\d)?\s*)?\+?\s*(years?|yrs?|months?)\b/i;
const FRESHER_PATTERN = /\b(freshers?|no\s+(?:prior\s+)?experience\s+(?:required|needed)|0\s*(?:-|–|to)\s*\d+\s*(?:years?|yrs?))\b/i;
const CERTIFICATION_PATTERN = /\b(certified|certification|certificate)\b/i;
const CERTIFICATION_PERK = /\b(provide|provided|offer(?:ed)?|will\s+(?:get|receive|be\s+given)|on\s+completion|upon\s+completion|completion\s+certificate|certificate\s+of\s+(?:completion|internship)|internship\s+certificate|experience\s+certificate|letter\s+of\s+recommendation)\b/i;

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
}

function clip(text: string, max = 220): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function sentencesOf(text: string): string[] {
  return text
    .replace(/\r/g, '')
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z(])|;\s+|\s[•·▪●]\s|^\s*[-*•]\s+/m)
    .map((s) => s.replace(/^[\s•·▪●\-*]+/, '').trim())
    .filter((s) => s.length > 1);
}

const RANK: Record<RequirementLevel, number> = { mandatory: 3, preferred: 2, unclear: 1 };

const CUE_REASON: Record<RequirementLevel, string> = {
  mandatory: 'The listing states this as required.',
  preferred: 'The listing states this as preferred / good to have.',
  unclear: 'The listing mentions this but does not say whether it is required.',
};

/** Level of each comma-separated segment, honouring cues before and after it. */
function segmentLevels(sentence: string, mode: RequirementLevel | null): { text: string; level: RequirementLevel }[] {
  const wholePreferred = TRAILING_PREFERRED.test(sentence) && !STRONG_MANDATORY.test(sentence);
  const segments = sentence.split(/,\s*|\s+but\s+|\s+while\s+|\s+whereas\s+/i).filter(Boolean);
  const own: (RequirementLevel | null)[] = segments.map((seg) =>
    wholePreferred ? 'preferred' : PREFERRED_CUE.test(seg) ? 'preferred' : MANDATORY_CUE.test(seg) ? 'mandatory' : null
  );
  const result: { text: string; level: RequirementLevel }[] = [];
  let carry: RequirementLevel | null = null;
  for (let i = 0; i < segments.length; i += 1) {
    if (own[i]) carry = own[i];
    const next = own.slice(i + 1).find(Boolean) ?? null;
    result.push({ text: segments[i], level: own[i] ?? carry ?? next ?? mode ?? 'unclear' });
  }
  return result;
}

function levelOfSentence(sentence: string, mode: RequirementLevel | null): RequirementLevel {
  if (PREFERRED_CUE.test(sentence) && !STRONG_MANDATORY.test(sentence)) return 'preferred';
  if (MANDATORY_CUE.test(sentence)) return 'mandatory';
  return mode ?? 'unclear';
}

const SPECIFIC_ENGINEERING = new Set(['Computer Science', 'Information Technology', 'Electronics', 'Mechanical', 'Civil']);

/** Disciplines named in a sentence. Degree names ("Bachelor of Engineering", "B.Tech") are not disciplines. */
export function disciplinesIn(sentence: string): string[] {
  const withoutDegreeNames = sentence
    .replace(/(?:bachelor|master)(?:'s)?\s+of\s+(?:engineering|technology|science|arts|commerce|computer\s+applications?|business\s+administration|design)/gi, ' ')
    .replace(/\b(?:b|m)\.?\s?(?:tech|e|sc|com|des)\b\.?/gi, ' ');
  const found = DISCIPLINES.filter((d) => d.pattern.test(withoutDegreeNames)).map((d) => d.label);
  // "Mechanical Engineering" asks for the branch, not any engineering degree.
  return found.includes('Engineering') && found.some((d) => SPECIFIC_ENGINEERING.has(d)) ? found.filter((d) => d !== 'Engineering') : found;
}

export function parseEducationRequirement(sentence: string): EducationRequirement | null {
  if (!EDUCATION_MENTION.test(sentence)) return null;
  const degrees = DEGREE_TOKENS.filter((d) => d.pattern.test(sentence));
  const levels = new Set<EducationLevel>(degrees.map((d) => d.level));
  if (/\b(bachelor(?:'s)?|undergraduate|graduates?|graduation|degree)\b/i.test(sentence) && !/post[\s-]?graduate/i.test(sentence)) levels.add('undergraduate');
  if (/\b(master(?:'s)?|post[\s-]?graduate|\bpg\b)\b/i.test(sentence)) levels.add('postgraduate');
  if (/\bdiploma\b/i.test(sentence)) levels.add('diploma');
  if (/\b(12th|class\s+xii|higher\s+secondary)\b/i.test(sentence)) levels.add('class_xii');
  const batchYears = Array.from(
    new Set(
      [...sentence.matchAll(/\b(20[1-3]\d)\b/g)]
        .filter(() => /\b(batch|pass[\s-]?outs?|passing|graduat\w*|graduating|year\s+of\s+passing)\b/i.test(sentence))
        .map((m) => Number(m[1]))
    )
  );
  const preFinal = /\bpre[\s-]?final(?:[\s-]year)?\b/i.test(sentence);
  const final = /\bfinal[\s-]year\b/i.test(sentence.replace(/\bpre[\s-]?final[\s-]year\b/gi, ' '));
  const studyYear =
    preFinal || final
      ? { preFinal, final, graduates: /\b(?:(?<!under)(?<!post)(?<!post[\s-])graduates?|graduated|fresh(?:ers?)?|pass[\s-]?outs?)\b/i.test(sentence) }
      : undefined;
  if (!levels.size && !batchYears.length && !studyYear) return null;
  const anyDiscipline = /\bany\s+(?:graduate|degree|discipline|stream|branch|bachelor)/i.test(sentence);
  return {
    levels: Array.from(levels),
    degrees: degrees.map((d) => d.token),
    disciplines: anyDiscipline ? [] : disciplinesIn(sentence),
    allowsRelated: /\b(related|equivalent|similar|allied|relevant)\b/i.test(sentence) || anyDiscipline,
    batchYears,
    requiresCompleted: /\b(completed|degree\s+holders?|must\s+have\s+(?:a|completed)|graduated)\b/i.test(sentence) && !studyYear,
    ...(studyYear ? { studyYear } : {}),
  };
}

export function parseExperienceRequirement(sentence: string): number | null {
  const m = sentence.match(EXPERIENCE_PATTERN) ?? sentence.match(EXPERIENCE_PATTERN_2);
  if (m) {
    const value = Number(m[1]);
    const unit = (m[3] ?? m[2] ?? '').toLowerCase();
    const months = /month/.test(unit) ? value : Math.round(value * 12);
    return Number.isFinite(months) ? months : null;
  }
  if (FRESHER_PATTERN.test(sentence)) return 0;
  return null;
}

function describeEducation(e: EducationRequirement, sentence: string): string {
  return clip(sentence, 140);
}

/** Skills in reading order, grouped when the listing offers a choice ("Java or Python", "React/Angular/Vue"). */
function skillGroups(sentence: string): { skill: string; index: number }[][] {
  const mentions = findSkillMentionsAt(sentence).map((m) => ({ skill: m.skill, index: m.index, end: m.index + m.matchedText.length }));
  const groups: { skill: string; index: number; end: number }[][] = [];
  for (const m of mentions) {
    const last = groups[groups.length - 1];
    const prev = last?.[last.length - 1];
    const gap = prev ? sentence.slice(prev.end, m.index) : '';
    // "HTML/CSS" means both, not a choice.
    const bothPair = prev && /^\s*\/\s*$/.test(gap) && new Set([prev.skill, m.skill]).size === 2 && [prev.skill, m.skill].every((x) => x === 'HTML5' || x === 'CSS3');
    if (prev && !bothPair && /^\s*(?:,?\s*or|\/|\|)\s*(?:either\s+)?$/i.test(gap)) last.push(m);
    else if (prev && /^\s*,\s*$/.test(gap) && /^\s*(?:,?\s*or|\/)\s/i.test(sentence.slice(m.end, m.end + 5)) ) last.push(m);
    else groups.push([m]);
  }
  return groups.map((g) => g.map(({ skill, index }) => ({ skill, index })));
}

const sameWording = (a: string, b: string) => a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase();

function addRequirement(list: ListingRequirement[], req: ListingRequirement) {
  const existing = list.find((r) => r.id === req.id);
  if (!existing) {
    list.push(req);
    return;
  }
  if (RANK[req.level] > RANK[existing.level]) Object.assign(existing, req);
}

/** Requirements stated in free listing text (e.g. a live Jooble description). Never uses the job title. */
export function extractListingRequirements(text: string, options: { defaultMode?: RequirementLevel | null } = {}): ListingRequirement[] {
  const list: ListingRequirement[] = [];
  let mode: RequirementLevel | null = options.defaultMode ?? null;

  for (const rawSentence of sentencesOf(text)) {
    let sentence = rawSentence;
    const heading = MODE_HEADINGS.find((h) => h.pattern.test(sentence));
    if (heading) {
      mode = heading.mode;
      const rest = sentence.replace(/^[^:]*:\s*/, '');
      if (!rest || rest === sentence) continue;
      sentence = rest;
    }
    const evidence = clip(rawSentence);
    const sentenceLevel = heading ? (heading.mode ?? 'unclear') : levelOfSentence(sentence, mode);
    let classified = false;

    // Experience
    const months = parseExperienceRequirement(sentence);
    if (months !== null && /experience|exp\b|fresher/i.test(sentence)) {
      classified = true;
      if (months > 0) {
        const years = months % 12 === 0 ? `${months / 12} year${months === 12 ? '' : 's'}` : `${months} months`;
        addRequirement(list, {
          id: 'experience-min',
          category: 'experience',
          level: sentenceLevel === 'unclear' ? 'mandatory' : sentenceLevel,
          requirement: `At least ${years} of work experience`,
          minMonths: months,
          evidence,
          reason: sentenceLevel === 'preferred' ? CUE_REASON.preferred : 'The listing states a minimum amount of experience.',
        });
      }
    }

    // Education
    const education = parseEducationRequirement(sentence);
    if (education) {
      classified = true;
      const level = PREFERRED_CUE.test(sentence) && !STRONG_MANDATORY.test(sentence) ? 'preferred' : 'mandatory';
      addRequirement(list, {
        id: `education-${slug(sentence).slice(0, 40)}`,
        category: 'education',
        level,
        requirement: describeEducation(education, sentence),
        education,
        evidence,
        reason: level === 'preferred' ? CUE_REASON.preferred : 'The listing states this education requirement.',
      });
    }

    // Certifications (explicitly named; perks such as "certificate on completion" are ignored)
    if (CERTIFICATION_PATTERN.test(sentence) && !CERTIFICATION_PERK.test(sentence)) {
      classified = true;
      const level = sentenceLevel;
      addRequirement(list, {
        id: `certification-${slug(sentence).slice(0, 40)}`,
        category: 'certification',
        level,
        requirement: clip(sentence, 140),
        certification: sentence,
        evidence,
        reason: CUE_REASON[level],
      });
    }

    // Skills, by position, so "A is required, B is a plus" and "A or B" are read correctly.
    const segments = segmentLevels(sentence, heading ? heading.mode : mode);
    const levelAt = (index: number) => {
      let offset = 0;
      for (const seg of segments) {
        const at = sentence.indexOf(seg.text, offset);
        if (at >= 0 && index < at + seg.text.length) return seg.level;
        if (at >= 0) offset = at + seg.text.length;
      }
      return segments[segments.length - 1]?.level ?? 'unclear';
    };
    for (const group of skillGroups(sentence)) {
      classified = true;
      const level = levelAt(group[0].index);
      const names = group.map((g) => g.skill);
      addRequirement(list, {
        id: `skill-${slug(names.join('-or-'))}`,
        category: 'skill',
        level,
        requirement: names.join(' or '),
        skill: names[0],
        alternatives: names.length > 1 ? names : undefined,
        evidence,
        reason: names.length > 1 ? `${CUE_REASON[level]} Any one of these is enough.` : CUE_REASON[level],
      });
    }

    // Other explicit mandatory criteria (availability, location, …) that a resume cannot prove.
    if (!classified && STRONG_MANDATORY.test(sentence) && sentence.length >= 12 && sentence.length <= 220) {
      addRequirement(list, {
        id: `other-${slug(sentence).slice(0, 40)}`,
        category: 'other',
        level: 'mandatory',
        requirement: clip(sentence, 140),
        evidence,
        reason: 'The listing states this as a requirement.',
      });
    }
  }
  return list;
}

/** Requirements of an opportunity, with their level and listing evidence. */
export function requirementsForOpportunity(opportunity: Opportunity): ListingRequirement[] {
  if (opportunity.source === 'jooble') {
    // Live listings: derived from the description only (stored skill lists from older versions are ignored).
    const list: ListingRequirement[] = [];
    for (const chunk of [opportunity.summary, ...(opportunity.responsibilities ?? []), ...(opportunity.eligibilityCriteria ?? [])]) {
      for (const req of extractListingRequirements(chunk)) addRequirement(list, req);
    }
    return list;
  }

  // Structured listings: skills are stated explicitly as mandatory or preferred. Every
  // listed mandatory skill keeps its own row and its own wording; aliases are used for
  // matching only, so two items are never merged into one.
  const list: ListingRequirement[] = [];
  const skillId = (skill: string) => {
    const canonical = `skill-${slug(canonicalSkill(skill))}`;
    const taken = list.find((r) => r.id === canonical);
    return !taken || sameWording(taken.requirement, skill) ? canonical : `skill-${slug(skill)}-listed`;
  };
  for (const skill of opportunity.mandatorySkills) {
    addRequirement(list, {
      id: skillId(skill),
      category: 'skill',
      level: 'mandatory',
      requirement: skill,
      skill,
      alternatives: alternativeSkills(skill) ?? undefined,
      evidence: `Mandatory skills: ${opportunity.mandatorySkills.join(', ')}`,
      reason: 'Listed under the mandatory skills for this role.',
    });
  }
  for (const skill of opportunity.preferredSkills) {
    // Already required under the same or another name: the mandatory row covers it.
    if (list.some((r) => r.level === 'mandatory' && canonicalSkill(r.requirement) === canonicalSkill(skill))) continue;
    addRequirement(list, {
      id: skillId(skill),
      category: 'skill',
      level: 'preferred',
      requirement: skill,
      skill,
      alternatives: alternativeSkills(skill) ?? undefined,
      evidence: `Preferred skills: ${opportunity.preferredSkills.join(', ')}`,
      reason: 'Listed under the preferred skills for this role.',
    });
  }
  opportunity.eligibilityCriteria.forEach((criterion, index) => {
    const education = parseEducationRequirement(criterion);
    const months = parseExperienceRequirement(criterion);
    if (education) {
      addRequirement(list, {
        id: `education-${index + 1}`,
        category: 'education',
        level: 'mandatory',
        requirement: criterion,
        education,
        evidence: criterion,
        reason: 'Listed under the eligibility criteria for this role.',
      });
    } else if (months !== null) {
      addRequirement(list, {
        id: `experience-${index + 1}`,
        category: 'experience',
        level: 'mandatory',
        requirement: criterion,
        minMonths: months,
        evidence: criterion,
        reason: 'Listed under the eligibility criteria for this role.',
      });
    } else {
      addRequirement(list, {
        id: `criterion-${index + 1}`,
        category: 'other',
        level: 'mandatory',
        requirement: criterion,
        evidence: criterion,
        reason: 'Listed under the eligibility criteria for this role.',
      });
    }
  });
  return list;
}
