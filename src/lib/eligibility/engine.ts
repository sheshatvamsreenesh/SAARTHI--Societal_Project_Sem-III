import type {
  EligibilityOverall,
  Opportunity,
  ParsedResume,
  RequirementCheck,
  StudentApplication,
} from '../../types/saarthi';
import { definitionFor, evidenceLines, findSkillEvidence } from '../skills/taxonomy';

/**
 * Evidence-based eligibility. Each requirement is Met (direct evidence line
 * found), Missing (no evidence and nothing related), or Unclear (related
 * evidence only, unreadable text, or a criterion a resume cannot prove).
 * A requirement is never marked Met without a quoted line from the resume.
 */

const DISCIPLINES: { label: string; pattern: RegExp }[] = [
  { label: 'Computer Science', pattern: /computer science|\bcse\b|\bcs\b|computer engineering|computer applications|\bbca\b|\bmca\b/i },
  { label: 'Information Technology', pattern: /information technology|\bit\b(?! sector)/i },
  { label: 'Engineering', pattern: /engineering|b\.?\s?tech|b\.?\s?e\b|m\.?\s?tech/i },
  { label: 'Electronics', pattern: /electronics|\bece\b|\beee\b|electrical/i },
  { label: 'Mathematics', pattern: /mathematics|\bmaths?\b/i },
  { label: 'Statistics', pattern: /statistics/i },
  { label: 'Commerce', pattern: /commerce|b\.?\s?com|m\.?\s?com/i },
  { label: 'Management', pattern: /management|\bbba\b|\bmba\b|pgdm/i },
  { label: 'Economics', pattern: /economics/i },
  { label: 'Science', pattern: /b\.?\s?sc|m\.?\s?sc|science/i },
  { label: 'Design', pattern: /design|\bb\.?\s?des\b|fine arts/i },
  { label: 'CFA', pattern: /\bcfa\b/i },
];

const UNDERGRAD_PATTERN = /undergraduate|bachelor|graduate|degree|b\.?\s?tech|b\.?\s?e\b|b\.?\s?sc|b\.?\s?com|bba|bca|mca|m\.?\s?tech|m\.?\s?sc|pursuing/i;
const ANY_DEGREE_PATTERN = /\b(b\.?\s?tech|b\.?\s?e|m\.?\s?tech|bca|mca|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|bba|mba|b\.?\s?a|m\.?\s?a|bachelor|master|ph\.?\s?d|pgdm|b\.?\s?des)\b/i;

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

function skillCheck(skill: string, kind: 'mandatory' | 'preferred', lines: string[], quality: ParsedResume['textQuality']): RequirementCheck {
  const id = `${kind}-${slug(skill)}`;
  const def = definitionFor(skill);
  const hit = findSkillEvidence(def, lines);
  if (hit.matched) {
    return {
      id,
      kind,
      requirement: skill,
      status: 'Met',
      evidence: hit.evidence,
      reason: hit.matchedText.toLowerCase() === skill.toLowerCase() ? `"${hit.matchedText}" is mentioned in your resume.` : `Equivalent term "${hit.matchedText}" found in your resume.`,
      blocking: kind === 'mandatory',
    };
  }
  for (const related of def.related ?? []) {
    const relatedHit = findSkillEvidence(definitionFor(related), lines);
    if (relatedHit.matched) {
      return {
        id,
        kind,
        requirement: skill,
        status: 'Unclear',
        evidence: relatedHit.evidence,
        reason: `Related skill "${relatedHit.matchedText}" found, but ${skill} itself is not mentioned. Add a clarification if you have used ${skill}.`,
        blocking: kind === 'mandatory',
      };
    }
  }
  if (quality === 'low') {
    return {
      id,
      kind,
      requirement: skill,
      status: 'Unclear',
      evidence: '',
      reason: 'The resume text could not be read clearly (it may be scanned or image-based), so this skill could not be checked.',
      blocking: kind === 'mandatory',
    };
  }
  return {
    id,
    kind,
    requirement: skill,
    status: 'Missing',
    evidence: '',
    reason: `No mention of ${skill} or an equivalent term was found in your resume.`,
    blocking: kind === 'mandatory',
  };
}

function criterionCheck(criterion: string, index: number, parsed: ParsedResume, lines: string[]): RequirementCheck {
  const id = `criterion-${index + 1}-${slug(criterion).slice(0, 40)}`;
  const isEducation = UNDERGRAD_PATTERN.test(criterion) || DISCIPLINES.some((d) => d.pattern.test(criterion) && /degree|graduate|b\.|m\.|bachelor|pursuing|background|discipline|candidates/i.test(criterion));

  if (!isEducation) {
    return {
      id,
      kind: 'criterion',
      requirement: criterion,
      status: 'Unclear',
      evidence: '',
      reason: 'This cannot be verified automatically from a resume. Confirm it yourself before applying.',
      blocking: false,
    };
  }

  const educationLines = parsed.education.map((e) => e.evidence).filter(Boolean);
  const pool = educationLines.length ? educationLines : lines.filter((l) => ANY_DEGREE_PATTERN.test(l));
  const wanted = DISCIPLINES.filter((d) => d.pattern.test(criterion));
  const anyDegree = /any (undergraduate|graduate|degree|discipline)/i.test(criterion);

  for (const line of pool) {
    if (!ANY_DEGREE_PATTERN.test(line) && !/degree|graduat|pursuing/i.test(line)) continue;
    const discipline = wanted.find((d) => d.pattern.test(line));
    if (anyDegree || discipline || (!wanted.length && ANY_DEGREE_PATTERN.test(line))) {
      return {
        id,
        kind: 'criterion',
        requirement: criterion,
        status: 'Met',
        evidence: line,
        reason: discipline ? `Your education lists ${discipline.label}.` : 'Your resume lists a qualifying degree.',
        blocking: true,
      };
    }
  }

  return {
    id,
    kind: 'criterion',
    requirement: criterion,
    status: 'Unclear',
    evidence: pool[0] ?? '',
    reason: pool.length
      ? 'Your listed education does not clearly match this criterion (related disciplines may still be accepted). Add a clarification if it applies to you.'
      : 'No education details could be found in your resume. Add a clarification with your degree and discipline.',
    blocking: true,
  };
}

export interface EligibilityAnalysis {
  requirements: RequirementCheck[];
  overall: EligibilityOverall;
  metCount: number;
  missingCount: number;
  unclearCount: number;
}

export function analyseEligibility(
  opportunity: Opportunity,
  resumeText: string,
  parsed: ParsedResume,
  clarifications: Record<string, string> = {}
): EligibilityAnalysis {
  const lines = evidenceLines(resumeText);
  const requirements: RequirementCheck[] = [
    ...opportunity.mandatorySkills.map((s) => skillCheck(s, 'mandatory', lines, parsed.textQuality)),
    ...opportunity.preferredSkills.map((s) => skillCheck(s, 'preferred', lines, parsed.textQuality)),
    ...opportunity.eligibilityCriteria.map((c, i) => criterionCheck(c, i, parsed, lines)),
  ];

  if (!requirements.some((r) => r.blocking)) {
    requirements.push({
      id: 'listing-requirements',
      kind: 'criterion',
      requirement: 'Requirements stated in the original listing',
      status: 'Unclear',
      evidence: '',
      reason: 'This listing does not state structured skill or education requirements. Read the original listing and add a clarification once you have checked them.',
      blocking: true,
    });
  }

  return { requirements, ...summarise(requirements, clarifications) };
}

/** Overall status from requirement statuses; Unclear items with a student clarification count as resolved (self-declared). */
export function summarise(
  requirements: RequirementCheck[],
  clarifications: Record<string, string>
): Omit<EligibilityAnalysis, 'requirements'> {
  const mandatory = requirements.filter((r) => r.kind === 'mandatory');
  const missingMandatory = mandatory.filter((r) => r.status === 'Missing').length;
  const metMandatory = mandatory.filter((r) => r.status === 'Met').length;
  const unresolved = requirements.filter((r) => r.blocking && r.status === 'Unclear' && !clarifications[r.id]?.trim()).length;

  let overall: EligibilityOverall;
  if (missingMandatory > 0) {
    overall = metMandatory >= Math.ceil(mandatory.length / 2) ? 'partially_eligible' : 'not_eligible';
  } else if (unresolved > 0) {
    overall = 'needs_clarification';
  } else {
    overall = 'eligible';
  }

  return {
    overall,
    metCount: requirements.filter((r) => r.status === 'Met').length,
    missingCount: requirements.filter((r) => r.status === 'Missing').length,
    unclearCount: requirements.filter((r) => r.status === 'Unclear').length,
  };
}

export function applicationEligibilityStatus(overall: EligibilityOverall): StudentApplication['eligibilityStatus'] {
  switch (overall) {
    case 'eligible':
      return 'Meets Baseline Eligibility';
    case 'partially_eligible':
      return 'Partially Eligible';
    case 'needs_clarification':
      return 'Needs Clarification';
    default:
      return 'Not Eligible';
  }
}

export const OVERALL_LABELS: Record<EligibilityOverall, string> = {
  eligible: 'Meets Baseline Eligibility',
  partially_eligible: 'Partially Eligible',
  needs_clarification: 'Needs Clarification',
  not_eligible: 'Not Eligible Yet',
};
