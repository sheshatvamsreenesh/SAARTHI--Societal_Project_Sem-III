import type {
  EligibilityOverall,
  Opportunity,
  ParsedResume,
  RequirementCheck,
  RequirementEvidence,
  ResumeEducationEntry,
  ResumeSkillEvidence,
  StudentApplication,
} from '../../types/saarthi';
import { DISCIPLINES, requirementsForOpportunity, type ListingRequirement } from '../opportunities/requirements';
import { isLearningText, parseResumeText, RESUME_PARSER_VERSION, resumeSections, type ResumeSection } from '../resume/parse';
import { assessmentTagsFor } from '../assessment/policy';
import { countsAsEvidence, matchingEvidence, strongest } from '../skills/evidence';
import { canonicalSkill, definitionFor, isKnownSkill, lineMentions } from '../skills/taxonomy';

/**
 * Evidence-based eligibility (V3).
 *
 * Every requirement is Found ("Met"), Missing or Unclear:
 * - Found only with evidence from the resume's Technical Skills, Projects,
 *   Work Experience or Certifications (education for education criteria).
 * - Missing when the resume text is readable and the requirement is clearly
 *   not met.
 * - Unclear when the listing is vague, the resume only hints at it, or a
 *   resume cannot prove it (e.g. availability).
 *
 * Overall: Not Eligible if any mandatory requirement is Missing; otherwise
 * Needs Clarification if any blocking item is Unclear (and not clarified by the
 * student); otherwise Eligible. No scores or percentages are invented.
 */

export const ELIGIBILITY_ENGINE_VERSION = 3;

const CLAIM_SOURCES = new Set(['skills', 'project', 'experience', 'certification']);

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Resume evidence usable for skills; resumes without headings fall back to the whole text. */
function claimEvidence(parsed: ParsedResume): ResumeSkillEvidence[] {
  return (parsed.skillEvidence ?? []).filter((e) => countsAsEvidence(e, parsed));
}

function evidenceItems(hits: ResumeSkillEvidence[]): RequirementEvidence[] {
  const seen = new Set<string>();
  const out: RequirementEvidence[] = [];
  for (const h of hits) {
    if (seen.has(h.sourceLabel)) continue;
    seen.add(h.sourceLabel);
    out.push({ source: h.sourceLabel, text: h.evidence });
    if (out.length >= 4) break;
  }
  return out;
}

function skillHits(skill: string, ctx: CheckContext): ResumeSkillEvidence[] {
  const def = definitionFor(skill);
  const direct = matchingEvidence(skill, ctx.pool);
  if (isKnownSkill(skill)) return direct;
  // Skills outside the taxonomy: literal, boundary-safe wording in the claim sections.
  const out: ResumeSkillEvidence[] = [...direct];
  for (const section of ctx.sections) {
    if (!CLAIM_SOURCES.has(section.source) && !(ctx.noSections && section.source === 'other')) continue;
    for (const line of section.lines) {
      const matched = lineMentions(def, line);
      if (matched && !isLearningText(line) && !direct.some((d) => d.source === section.source)) out.push({ skill: def.name, category: 'other', source: section.source, sourceLabel: section.label, evidence: line.slice(0, 200), matchedText: matched });
    }
  }
  return out;
}

interface CheckContext {
  parsed: ParsedResume;
  pool: ResumeSkillEvidence[];
  others: ResumeSkillEvidence[];
  lowText: boolean;
  sections: ResumeSection[];
  noSections: boolean;
  now: Date;
}

function sourceSummary(items: RequirementEvidence[]): string {
  return joinNames(items.map((i) => i.source));
}

function skillCheck(req: ListingRequirement, ctx: CheckContext): RequirementCheck {
  if (req.alternatives && req.alternatives.length > 1) return alternativesCheck(req, ctx);
  return singleSkillCheck(req, ctx);
}

/** "Java or Python": found when any alternative is found; otherwise the weakest result explains why. */
function alternativesCheck(req: ListingRequirement, ctx: CheckContext): RequirementCheck {
  const results = req.alternatives!.map((skill) => singleSkillCheck({ ...req, skill, alternatives: undefined, requirement: skill }, ctx));
  const met = results.find((r) => r.status === 'Met');
  const assessmentTags = Array.from(new Set(req.alternatives!.flatMap(assessmentTagsFor)));
  const base = { assessmentTags, ...(met ?? results.find((r) => r.status === 'Unclear') ?? results[0]), id: req.id, requirement: req.requirement };
  // The assessment covers the option the student has; without one, any option may be asked.
  if (!met) base.assessmentTags = assessmentTags;
  if (met) return { ...base, reason: `${met.requirement}: ${met.reason} The listing accepts any one of ${req.alternatives!.join(' or ')}.` };
  if (results.some((r) => r.status === 'Unclear')) {
    return { ...base, status: 'Unclear', reason: results.filter((r) => r.status === 'Unclear').map((r) => `${r.requirement}: ${r.reason}`).join(' ') };
  }
  return { ...base, status: req.level === 'unclear' ? 'Unclear' : 'Missing', evidence: '', evidenceItems: undefined, evidenceSource: undefined, reason: `None of ${req.alternatives!.join(', ')} was found in your Technical Skills, Projects, Work Experience or Certifications.` };
}

function singleSkillCheck(req: ListingRequirement, ctx: CheckContext): RequirementCheck {
  const skill = req.skill ?? req.requirement;
  const def = definitionFor(skill);
  const kind = req.level === 'mandatory' ? 'mandatory' : req.level === 'preferred' ? 'preferred' : 'criterion';
  const base = {
    id: req.id,
    kind,
    // The listing's own wording is kept; the canonical name is only used for matching.
    requirement: req.requirement,
    assessmentTags: assessmentTagsFor(skill),
    engineVersion: ELIGIBILITY_ENGINE_VERSION,
    level: req.level,
    category: 'skill' as const,
    listingEvidence: req.evidence,
  } satisfies Partial<RequirementCheck>;
  const blockingIfNotFound = req.level !== 'preferred';

  // Combined requirement such as "HTML & CSS".
  if (def.allOf) {
    const parts = def.allOf.map((part) => ({ part, hits: skillHits(part, ctx) }));
    const missing = parts.filter((p) => !p.hits.length).map((p) => p.part);
    if (!missing.length) {
      const items = evidenceItems(parts.flatMap((p) => p.hits));
      return { ...base, status: 'Met', evidence: items[0]?.text ?? '', evidenceSource: items[0]?.source, evidenceItems: items, reason: `Found ${joinNames(def.allOf)} in ${sourceSummary(items)}.`, blocking: false, proficiency: parts.every((p) => strongest(p.hits) === 'demonstrated') ? 'demonstrated' : 'claimed' };
    }
    if (ctx.lowText) {
      return { ...base, status: 'Unclear', evidence: '', reason: 'The resume text could not be read clearly, so this could not be checked.', blocking: blockingIfNotFound };
    }
    const found = parts.filter((p) => p.hits.length).map((p) => p.part);
    const status = req.level === 'unclear' ? 'Unclear' : 'Missing';
    return {
      ...base,
      status,
      evidence: '',
      reason: `${joinNames(missing)} ${missing.length > 1 ? 'were' : 'was'} not found in your resume${found.length ? ` (${joinNames(found)} ${found.length > 1 ? 'were' : 'was'} found)` : ''}.${req.level === 'unclear' ? ' The listing does not say whether this is required.' : ''}`,
      blocking: blockingIfNotFound,
    };
  }

  const hits = skillHits(skill, ctx);
  if (hits.length) {
    const items = evidenceItems(hits);
    const viaOther = hits.every((h) => h.skill.toLowerCase() !== def.name.toLowerCase()) ? hits[0].skill : null;
    const asWritten = viaOther ? undefined : hits.find((h) => h.matchedText && h.matchedText.toLowerCase() !== def.name.toLowerCase())?.matchedText;
    return {
      ...base,
      status: 'Met',
      proficiency: strongest(hits) ?? 'claimed',
      evidence: items[0].text,
      evidenceSource: items[0].source,
      evidenceItems: items,
      reason: `Found in ${sourceSummary(items)}${viaOther ? ` (shown through ${viaOther})` : asWritten ? ` (written as “${asWritten}”)` : ''}.`,
      blocking: false,
    };
  }

  if (ctx.lowText) {
    return { ...base, status: 'Unclear', evidence: '', reason: 'The resume text could not be read clearly (it may be scanned), so this skill could not be checked.', blocking: blockingIfNotFound };
  }

  // Still being learned: shown, but not proof of the skill.
  const learning = matchingEvidence(skill, ctx.others).filter((e) => e.proficiency === 'learning');
  if (learning.length) {
    const items = evidenceItems(learning);
    return {
      ...base,
      status: req.level === 'unclear' ? 'Unclear' : 'Missing',
      proficiency: 'learning',
      evidence: items[0].text,
      evidenceSource: items[0].source,
      evidenceItems: items,
      reason: `Learning / In Progress: the resume says ${def.name} is still being learned, so it is not counted as a proven skill.`,
      blocking: req.level === 'mandatory' || req.level === 'unclear',
    };
  }

  // Mentioned only outside the claim sections (summary, education, other).
  const elsewhere = matchingEvidence(skill, ctx.others);
  if (elsewhere.length) {
    const items = evidenceItems(elsewhere);
    return {
      ...base,
      status: 'Unclear',
      evidence: items[0].text,
      evidenceSource: items[0].source,
      evidenceItems: items,
      reason: `${def.name} is mentioned only in ${sourceSummary(items)}, not in your Technical Skills, Projects, Work Experience or Certifications. Add it there, or add a clarification if you have used it.`,
      blocking: blockingIfNotFound,
    };
  }

  // A distinct skill that suggests this one (e.g. Django suggests Python): never counted as found.
  const implied = (def.impliedBy ?? []).flatMap((name) => skillHits(name, ctx));
  if (implied.length) {
    const items = evidenceItems(implied);
    return {
      ...base,
      status: 'Unclear',
      evidence: items[0].text,
      evidenceSource: items[0].source,
      evidenceItems: items,
      reason: `Your resume shows ${joinNames(Array.from(new Set(implied.map((i) => i.skill))))}, which usually involves ${def.name}, but ${def.name} itself is not listed. Add it to your resume or add a clarification if you have used it.`,
      blocking: blockingIfNotFound,
    };
  }

  const related = (def.related ?? []).filter((name) => skillHits(name, ctx).length);
  const hint = related.length
    ? ` Your resume lists ${joinNames(related)}, which ${related.length > 1 ? 'are different skills and do' : 'is a different skill and does'} not count as ${def.name}.`
    : '';
  if (req.level === 'unclear') {
    return {
      ...base,
      status: 'Unclear',
      evidence: '',
      reason: `The listing mentions ${def.name} but does not say whether it is required, and your resume does not show it.${hint} Check the original listing.`,
      blocking: true,
    };
  }
  return {
    ...base,
    status: 'Missing',
    evidence: '',
    reason: `Not found in your Technical Skills, Projects, Work Experience or Certifications.${hint}`,
    blocking: req.level === 'mandatory',
  };
}

/* ------------------------------ Education ------------------------------ */

const DEGREE_TOKEN_PATTERNS: { token: string; pattern: RegExp }[] = [
  { token: 'btech', pattern: /\bb\.?\s?tech\b|bachelor\s+of\s+technology/i },
  { token: 'be', pattern: /\bb\.\s?e\b\.?|^be\b|bachelor\s+of\s+engineering/i },
  { token: 'bca', pattern: /\bbca\b|bachelor\s+of\s+computer\s+applications?/i },
  { token: 'bsc', pattern: /\bb\.?\s?sc\b|bachelor\s+of\s+science/i },
  { token: 'bcom', pattern: /\bb\.?\s?com\b|bachelor\s+of\s+commerce/i },
  { token: 'bba', pattern: /\bbba\b|bachelor\s+of\s+business/i },
  { token: 'ba', pattern: /\bb\.\s?a\b\.?|bachelor\s+of\s+arts/i },
  { token: 'bdes', pattern: /\bb\.?\s?des\b|bachelor\s+of\s+design/i },
  { token: 'mtech', pattern: /\bm\.?\s?tech\b|master\s+of\s+technology/i },
  { token: 'me', pattern: /\bm\.\s?e\b\.?|master\s+of\s+engineering/i },
  { token: 'mca', pattern: /\bmca\b|master\s+of\s+computer\s+applications?/i },
  { token: 'msc', pattern: /\bm\.?\s?sc\b|master\s+of\s+science/i },
  { token: 'mcom', pattern: /\bm\.?\s?com\b|master\s+of\s+commerce/i },
  { token: 'mba', pattern: /\bmba\b|\bpgdm\b|master\s+of\s+business/i },
];

const DEGREE_EQUIVALENTS: Record<string, string[]> = { be: ['be', 'btech'], btech: ['be', 'btech'], me: ['me', 'mtech'], mtech: ['me', 'mtech'] };

const LEVEL_RANK: Record<string, number> = { doctorate: 5, postgraduate: 4, undergraduate: 3, diploma: 2, class_xii: 1, class_x: 0, other: -1 };
const LEVEL_LABEL: Record<string, string> = {
  doctorate: 'a doctorate',
  postgraduate: 'a postgraduate degree',
  undergraduate: "a bachelor's degree",
  diploma: 'a diploma',
  class_xii: 'Class XII',
  class_x: 'Class X',
};

function levelOfEntry(e: ResumeEducationEntry): string {
  if (e.level) return e.level;
  const t = `${e.degree} ${e.institution}`;
  if (/ph\.?\s?d/i.test(t)) return 'doctorate';
  if (/m\.?\s?tech|mca|mba|m\.?\s?sc|master/i.test(t)) return 'postgraduate';
  if (/b\.?\s?tech|b\.\s?e|bca|b\.?\s?sc|b\.?\s?com|bba|bachelor/i.test(t)) return 'undergraduate';
  if (/diploma/i.test(t)) return 'diploma';
  if (/xii|12th|higher secondary|senior secondary/i.test(t)) return 'class_xii';
  return 'other';
}

/** Year in which the current academic year ends (July to June): 2027 for December 2026. */
export function academicEndYear(now: Date): number {
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
}

function describeEntry(e: ResumeEducationEntry): string {
  const years = e.graduationYear ? `${e.startYear ? `${e.startYear}–` : ''}${e.graduationYear}${e.expected ? ' (expected)' : ''}` : '';
  return [e.degree || 'Qualification not stated', e.institution, years].filter(Boolean).join(', ');
}

function educationCheck(req: ListingRequirement, ctx: CheckContext): RequirementCheck {
  const e = req.education!;
  const base = {
    id: req.id,
    kind: 'criterion' as const,
    requirement: req.requirement,
    engineVersion: ELIGIBILITY_ENGINE_VERSION,
    level: req.level,
    category: 'education' as const,
    listingEvidence: req.evidence,
  };
  const blocking = req.level !== 'preferred';
  const entries = ctx.parsed.education.filter((x) => x.degree || x.institution);

  if (!entries.length) {
    return {
      ...base,
      status: 'Unclear',
      evidence: '',
      reason: ctx.lowText
        ? 'The resume text could not be read clearly, so your education could not be checked.'
        : 'No education details could be read from your resume. Add a clarification with your degree, discipline and year.',
      blocking,
    };
  }

  const wantedRank = e.levels.length ? Math.min(...e.levels.map((l) => LEVEL_RANK[l] ?? 3)) : 3;
  const atLevel = entries.filter((x) => (LEVEL_RANK[levelOfEntry(x)] ?? -1) >= wantedRank);
  const highest = [...entries].sort((a, b) => (LEVEL_RANK[levelOfEntry(b)] ?? -1) - (LEVEL_RANK[levelOfEntry(a)] ?? -1))[0];
  const asEvidence = (x: ResumeEducationEntry) => ({ evidence: x.evidence || describeEntry(x), evidenceSource: 'Education', evidenceItems: [{ source: 'Education', text: describeEntry(x) }] });

  if (!atLevel.length) {
    const lowerKnown = entries.every((x) => levelOfEntry(x) !== 'other');
    return {
      ...base,
      status: lowerKnown && !ctx.lowText ? 'Missing' : 'Unclear',
      ...asEvidence(highest),
      reason: lowerKnown
        ? `The listing asks for ${LEVEL_LABEL[e.levels.sort((a, b) => (LEVEL_RANK[a] ?? 0) - (LEVEL_RANK[b] ?? 0))[0]] ?? 'a degree'}; your resume's highest qualification is ${highest.degree || 'not stated'}.`
        : 'Your qualification level could not be read clearly from the resume. Add a clarification.',
      blocking,
    };
  }

  // Specific degrees named by the listing (e.g. "B.E. / B.Tech / MCA").
  let candidates = atLevel;
  if (e.degrees.length) {
    // B.E. and B.Tech (and M.E. / M.Tech) are the same engineering degree under different names.
    const accepted = new Set(e.degrees.flatMap((t) => DEGREE_EQUIVALENTS[t] ?? [t]));
    const named = atLevel.filter((x) => DEGREE_TOKEN_PATTERNS.some((d) => accepted.has(d.token) && d.pattern.test(x.degree)));
    if (!named.length) {
      const unknownDegree = atLevel.every((x) => !DEGREE_TOKEN_PATTERNS.some((d) => d.pattern.test(x.degree)));
      return {
        ...base,
        status: e.allowsRelated || unknownDegree ? 'Unclear' : 'Missing',
        ...asEvidence(atLevel[0]),
        reason: e.allowsRelated || unknownDegree
          ? `The listing names specific degrees; your degree (${atLevel[0].degree}) is not one of them, but equivalent degrees may be accepted. Check with the employer and add a clarification.`
          : `The listing accepts specific degrees only; your degree (${atLevel[0].degree}) is not one of them.`,
        blocking,
      };
    }
    candidates = named;
  }

  // Disciplines.
  if (e.disciplines.length) {
    const wanted = DISCIPLINES.filter((d) => e.disciplines.includes(d.label));
    const matching = candidates.filter((x) => wanted.some((d) => d.pattern.test(`${x.degree} ${x.specialization ?? ''}`)));
    if (!matching.length) {
      const known = candidates.some((x) => DISCIPLINES.some((d) => d.pattern.test(`${x.degree} ${x.specialization ?? ''}`)));
      return {
        ...base,
        status: known && !e.allowsRelated ? 'Missing' : 'Unclear',
        ...asEvidence(candidates[0]),
        reason: known && !e.allowsRelated
          ? `The listing asks for ${joinNames(e.disciplines)}; your degree is in a different discipline.`
          : `The listing asks for ${joinNames(e.disciplines)}${e.allowsRelated ? ' or a related discipline' : ''}; your discipline does not clearly match. Add a clarification if it is accepted.`,
        blocking,
      };
    }
    candidates = matching;
  }

  // "Final-year students": worked out from today's date and the graduation year.
  if (e.studyYear) {
    const withYear = candidates.filter((x) => /^\d{4}$/.test(x.graduationYear));
    if (!withYear.length) {
      return { ...base, status: 'Unclear', ...asEvidence(candidates[0]), reason: 'The listing asks for a particular year of study; your graduation year could not be read. Add a clarification.', blocking };
    }
    const finalYear = academicEndYear(ctx.now);
    const fits = (year: number) =>
      (e.studyYear!.final && year === finalYear) || (e.studyYear!.preFinal && year === finalYear + 1) || (e.studyYear!.graduates && year < finalYear);
    const inYear = withYear.filter((x) => fits(Number(x.graduationYear)));
    if (!inYear.length) {
      const year = Number(withYear[0].graduationYear);
      const wanted = [e.studyYear.preFinal && `pre-final-year (graduating in ${finalYear + 1})`, e.studyYear.final && `final-year (graduating in ${finalYear})`, e.studyYear.graduates && 'graduated'].filter(Boolean).join(' or ');
      return {
        ...base,
        status: 'Missing',
        ...asEvidence(withYear[0]),
        reason: `The listing is for ${wanted} candidates; your resume shows graduation in ${year}${year > finalYear ? `, which is ${year - finalYear} year${year - finalYear === 1 ? '' : 's'} before final year is completed` : ''}.`,
        blocking,
      };
    }
    candidates = inYear;
  }

  // Graduation batch.
  if (e.batchYears.length) {
    const withYear = candidates.filter((x) => x.graduationYear);
    if (!withYear.length) {
      return { ...base, status: 'Unclear', ...asEvidence(candidates[0]), reason: `The listing is for the ${joinNames(e.batchYears.map(String))} batch; your graduation year could not be read. Add a clarification.`, blocking };
    }
    const inBatch = withYear.filter((x) => e.batchYears.includes(Number(x.graduationYear)));
    if (!inBatch.length) {
      return { ...base, status: 'Missing', ...asEvidence(withYear[0]), reason: `The listing is for the ${joinNames(e.batchYears.map(String))} batch; your resume shows graduation in ${withYear[0].graduationYear}.`, blocking };
    }
    candidates = inBatch;
  }

  const best = candidates[0];
  if (e.requiresCompleted && best.expected) {
    return {
      ...base,
      status: 'Unclear',
      ...asEvidence(best),
      reason: `The listing asks for a completed degree; your resume shows it as expected in ${best.graduationYear || 'a future year'}. Check whether students in their final year can apply.`,
      blocking,
    };
  }
  const discipline = DISCIPLINES.find((d) => d.pattern.test(`${best.degree} ${best.specialization ?? ''}`))?.label;
  return {
    ...base,
    status: 'Met',
    ...asEvidence(best),
    reason: `Your resume lists ${best.degree}${discipline ? ` (${discipline})` : ''}${best.expected && best.graduationYear ? `, expected ${best.graduationYear}` : ''}.`,
    blocking: false,
  };
}

/* ------------------------------ Experience ----------------------------- */

function experienceCheck(req: ListingRequirement, ctx: CheckContext): RequirementCheck {
  const base = {
    id: req.id,
    kind: 'criterion' as const,
    requirement: req.requirement,
    engineVersion: ELIGIBILITY_ENGINE_VERSION,
    level: req.level,
    category: 'experience' as const,
    listingEvidence: req.evidence,
    minMonths: req.minMonths ?? 0,
  };
  const blocking = req.level !== 'preferred';
  const needed = req.minMonths ?? 0;
  if (needed === 0) {
    return { ...base, status: 'Met', evidence: '', reason: 'The listing is open to freshers; no work experience is needed.', blocking: false };
  }
  const entries = ctx.parsed.experienceEntries ?? [];
  const known = entries.filter((x) => x.months !== null);
  const total = known.reduce((sum, x) => sum + (x.months ?? 0), 0);
  const items = entries.slice(0, 4).map((x) => ({ source: `Work Experience: ${[x.title, x.company].filter(Boolean).join(', ')}`, text: [x.title, x.company, x.duration].filter(Boolean).join(' · ') }));
  const projectsNote = (ctx.parsed.projectEntries ?? []).length ? ' Academic and personal projects are not counted as work experience.' : '';
  const years = (m: number) => (m >= 12 ? `${(m / 12).toFixed(m % 12 ? 1 : 0)} years` : `${m} month${m === 1 ? '' : 's'}`);

  if (ctx.lowText) {
    return { ...base, status: 'Unclear', evidence: '', reason: 'The resume text could not be read clearly, so your experience could not be checked.', blocking };
  }
  if (total >= needed && known.length) {
    return { ...base, status: 'Met', evidence: items[0]?.text ?? '', evidenceSource: items[0]?.source, evidenceItems: items, reason: `Your work experience adds up to about ${years(total)}.`, blocking: false };
  }
  if (entries.length > known.length) {
    return { ...base, status: 'Unclear', evidence: items[0]?.text ?? '', evidenceSource: items[0]?.source, evidenceItems: items, reason: `The dates of some work experience could not be read, so the total could not be compared with the ${years(needed)} asked for. Add a clarification.${projectsNote}`, blocking };
  }
  return {
    ...base,
    status: 'Missing',
    evidence: items[0]?.text ?? '',
    evidenceSource: items[0]?.source,
    evidenceItems: items,
    reason: entries.length
      ? `The listing asks for at least ${years(needed)}; your resume shows about ${years(total)} of work experience.${projectsNote}`
      : `The listing asks for at least ${years(needed)} of work experience; your resume does not list any.${projectsNote}`,
    blocking,
  };
}

/* ---------------------------- Certifications --------------------------- */

const STOP = new Set(['and', 'the', 'for', 'with', 'from', 'certified', 'certification', 'certificate', 'required', 'must', 'have', 'preferred', 'any', 'such', 'like', 'plus', 'are', 'is', 'in', 'of', 'a', 'an', 'or']);

function certificationCheck(req: ListingRequirement, ctx: CheckContext): RequirementCheck {
  const base = {
    id: req.id,
    kind: 'criterion' as const,
    requirement: req.requirement,
    engineVersion: ELIGIBILITY_ENGINE_VERSION,
    level: req.level,
    category: 'certification' as const,
    listingEvidence: req.evidence,
  };
  const blocking = req.level !== 'preferred';
  const words = (req.certification ?? req.requirement).toLowerCase().split(/[^a-z0-9+#.]+/).filter((wd) => wd.length >= 2 && !STOP.has(wd));
  const certs = ctx.parsed.certifications ?? [];
  const match = certs.find((c) => {
    const name = `${c.name} ${c.issuer}`.toLowerCase();
    const shared = words.filter((wd) => name.includes(wd));
    return shared.length >= Math.min(2, words.length) && shared.length > 0;
  });
  if (match) {
    return { ...base, status: 'Met', evidence: match.evidence, evidenceSource: `Certification: ${match.name}`, evidenceItems: [{ source: `Certification: ${match.name}`, text: match.evidence }], reason: 'A matching certification is listed in your resume.', blocking: false };
  }
  if (ctx.lowText || req.level === 'unclear' || !words.length) {
    return { ...base, status: 'Unclear', evidence: '', reason: 'This certification could not be verified from your resume. Check the original listing and add a clarification.', blocking };
  }
  return {
    ...base,
    status: 'Missing',
    evidence: '',
    reason: certs.length ? 'None of the certifications in your resume match this requirement.' : 'Your resume does not list any certifications.',
    blocking,
  };
}

function otherCheck(req: ListingRequirement): RequirementCheck {
  return {
    id: req.id,
    kind: 'criterion',
    requirement: req.requirement,
    status: 'Unclear',
    evidence: '',
    reason: 'A resume cannot confirm this. Check it yourself and add a clarification if it applies to you.',
    blocking: req.level !== 'preferred',
    engineVersion: ELIGIBILITY_ENGINE_VERSION,
    level: req.level,
    category: 'other',
    listingEvidence: req.evidence,
  };
}

/* -------------------------------- Main --------------------------------- */

export interface EligibilityAnalysis {
  requirements: RequirementCheck[];
  overall: EligibilityOverall;
  metCount: number;
  missingCount: number;
  unclearCount: number;
}

/** A parse from the current parser: stored V2 data, or a fresh parse of the stored text. */
function currentParsed(resumeText: string, parsed: ParsedResume | null | undefined): ParsedResume {
  if (parsed && parsed.parserVersion === RESUME_PARSER_VERSION) return parsed;
  return parseResumeText(resumeText);
}

export function analyseEligibility(
  opportunity: Opportunity,
  resumeText: string,
  parsedInput: ParsedResume | null | undefined,
  clarifications: Record<string, string> = {},
  options: { now?: Date } = {}
): EligibilityAnalysis {
  const parsed = currentParsed(resumeText, parsedInput);
  const pool = claimEvidence(parsed);
  const others = (parsed.skillEvidence ?? []).filter((e) => !pool.includes(e));
  const ctx: CheckContext = {
    parsed,
    pool,
    others,
    lowText: parsed.textQuality === 'low',
    sections: resumeSections(resumeText),
    noSections: (parsed.sectionsFound ?? []).length === 0,
    now: options.now ?? new Date(),
  };

  const listing = requirementsForOpportunity(opportunity);
  const requirements: RequirementCheck[] = listing.map((req) => {
    switch (req.category) {
      case 'skill':
        return skillCheck(req, ctx);
      case 'education':
        return educationCheck(req, ctx);
      case 'experience':
        return experienceCheck(req, ctx);
      case 'certification':
        return certificationCheck(req, ctx);
      default:
        return otherCheck(req);
    }
  });

  // Eligibility needs at least one requirement the listing states as mandatory.
  const hasMandatory = listing.some((r) => r.level === 'mandatory');
  if (!hasMandatory) {
    const mentioned = requirements.filter((r) => r.level === 'unclear' && r.category === 'skill');
    const foundMentioned = mentioned.filter((r) => r.status === 'Met').map((r) => r.requirement);
    const preferredOnly = listing.length > 0 && !mentioned.length;
    const reason = mentioned.length
      ? `The listing mentions ${joinNames(mentioned.map((r) => r.requirement))} but does not say which of them are required, and states no mandatory requirements.${foundMentioned.length ? ` Your resume shows ${joinNames(foundMentioned)}.` : ''} Read the full listing on the original site and add a clarification once you have checked its requirements.`
      : preferredOnly
      ? 'The listing names only preferred skills and states no mandatory skills, education or experience, so eligibility cannot be confirmed. Read the full listing and add a clarification once you have checked it.'
      : `The listing text available to SAARTHI (${opportunity.summary.length} characters) does not state any skills, education or experience requirements, so eligibility cannot be confirmed. Read the full listing on the original site and add a clarification once you have checked it.`;
    requirements.push({
      id: 'listing-requirements',
      kind: 'criterion',
      requirement: 'Requirements stated in the original listing',
      status: 'Unclear',
      evidence: '',
      reason,
      blocking: true,
      engineVersion: ELIGIBILITY_ENGINE_VERSION,
      level: 'unclear',
      category: 'listing',
      listingEvidence: opportunity.summary.slice(0, 300),
    });
  }

  return { requirements, ...summarise(requirements, clarifications) };
}

/** Overall status from requirement statuses; Unclear items with a student clarification count as resolved (self-declared). */
export function summarise(
  requirements: RequirementCheck[],
  clarifications: Record<string, string>
): Omit<EligibilityAnalysis, 'requirements'> {
  const v2 = requirements.some((r) => (r.engineVersion ?? 0) >= 2);
  const missingBlocking = requirements.filter((r) => r.status === 'Missing' && (v2 ? r.blocking : r.kind === 'mandatory')).length;
  const unresolved = requirements.filter((r) => r.blocking && r.status === 'Unclear' && !clarifications[r.id]?.trim()).length;

  let overall: EligibilityOverall;
  if (missingBlocking > 0) overall = 'not_eligible';
  else if (unresolved > 0) overall = 'needs_clarification';
  else overall = 'eligible';

  return {
    overall,
    metCount: requirements.filter((r) => r.status === 'Met').length,
    missingCount: requirements.filter((r) => r.status === 'Missing').length,
    unclearCount: requirements.filter((r) => r.status === 'Unclear').length,
  };
}

/** Prefix for clarifications kept from earlier checks that no longer apply to a current Unclear item. */
export const EARLIER_CLARIFICATION_PREFIX = 'earlier:';

function sameRequirement(a: string, b: string): boolean {
  const norm = (v: string) => canonicalSkill(v).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return norm(a) === norm(b);
}

/**
 * Carries a student's clarifications over to a new analysis without losing any.
 * - Same id and still Unclear: kept as is.
 * - Requirement renamed by a newer engine (e.g. "mandatory-react" → "skill-react") and
 *   still Unclear: moved to the new id.
 * - Anything else (the item is now Found / Missing, or no longer listed): kept under
 *   "earlier:<old id>" with its requirement name, shown to the student but not applied.
 */
export function carryOverClarifications(
  clarifications: Record<string, string>,
  previousRequirements: RequirementCheck[] | null | undefined,
  requirements: RequirementCheck[]
): Record<string, string> {
  const out: Record<string, string> = {};
  const unclear = requirements.filter((r) => r.status === 'Unclear');
  for (const [id, raw] of Object.entries(clarifications ?? {})) {
    const note = typeof raw === 'string' ? raw.trim() : '';
    if (!note) continue;
    if (id.startsWith(EARLIER_CLARIFICATION_PREFIX)) {
      out[id] = note;
      continue;
    }
    if (unclear.some((r) => r.id === id)) {
      out[id] = note;
      continue;
    }
    const old = previousRequirements?.find((r) => r.id === id);
    const target = old ? unclear.find((r) => !out[r.id] && !clarifications[r.id] && sameRequirement(r.requirement, old.requirement)) : undefined;
    if (target) {
      out[target.id] = note;
      continue;
    }
    const label = old?.requirement ?? requirements.find((r) => r.id === id)?.requirement ?? 'Earlier requirement';
    out[`${EARLIER_CLARIFICATION_PREFIX}${id}`] = note.startsWith(`${label}: `) ? note : `${label}: ${note}`;
  }
  return out;
}

/** Whether a stored result was produced by the current engine (older results are re-checked automatically). */
export function isCurrentEligibility(requirements: RequirementCheck[] | undefined): boolean {
  return Boolean(requirements?.length && requirements.every((r) => r.engineVersion === ELIGIBILITY_ENGINE_VERSION));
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
  eligible: 'Eligible',
  partially_eligible: 'Partially Eligible (earlier check)',
  needs_clarification: 'Needs Clarification',
  not_eligible: 'Not Eligible',
};

/** Stored application status in the wording used everywhere (student, recruiter and PDF). */
export function eligibilityStatusLabel(status: string): string {
  if (status === 'Meets Baseline Eligibility') return OVERALL_LABELS.eligible;
  if (status === 'Partially Eligible') return OVERALL_LABELS.partially_eligible;
  return status;
}

/** Missing mandatory requirements, for career guidance. */
export function missingMandatory(requirements: RequirementCheck[]): RequirementCheck[] {
  return requirements.filter((r) => r.blocking && r.status === 'Missing');
}

