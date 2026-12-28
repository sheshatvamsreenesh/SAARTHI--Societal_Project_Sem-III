import type { ParsedResume, ResumeSkillEvidence, SkillProficiency } from '../../types/saarthi';
import { resumeSections } from '../resume/parse';
import { alternativeSkills, definitionFor, isKnownSkill, lineMentions } from './taxonomy';

/**
 * One matching rule for a skill, used by the student eligibility report, the
 * recruiter's candidate view, the Career Preparation Plan and the PDF report.
 */
const CLAIM_SOURCES = new Set(['skills', 'project', 'experience', 'certification']);

type ParsedLike = Partial<ParsedResume> | null | undefined;

export interface SkillEvidence {
  skill: string;
  /** Evidence that counts, by resume section. */
  listed: ResumeSkillEvidence[];
  projects: ResumeSkillEvidence[];
  experience: ResumeSkillEvidence[];
  certifications: ResumeSkillEvidence[];
  /** Mentioned in education, summary or other sections only: a hint, not proof. */
  mentionedElsewhere: ResumeSkillEvidence[];
  /** The resume says the student is still learning it. */
  learning: ResumeSkillEvidence[];
  proficiency: SkillProficiency | null;
}

/** All evidence rows for a skill, including a more specific skill that proves it. */
export function matchingEvidence(skill: string, evidence: ResumeSkillEvidence[]): ResumeSkillEvidence[] {
  const def = definitionFor(skill);
  const names = new Set([def.name, ...(def.satisfiedBy ?? []), ...(isKnownSkill(skill) ? [] : [skill])].map((n) => n.toLowerCase()));
  return evidence.filter((e) => names.has(e.skill.toLowerCase()));
}

/** Rows that count as evidence. Resumes without recognised headings fall back to the whole text. */
export function countsAsEvidence(e: ResumeSkillEvidence, parsed: ParsedLike): boolean {
  if (e.proficiency === 'learning') return false;
  return CLAIM_SOURCES.has(e.source) || ((parsed?.sectionsFound ?? []).length === 0 && e.source === 'other');
}

/** Literal wording for skills outside the taxonomy (needs the resume text). */
export function literalEvidence(skill: string, resumeText: string): ResumeSkillEvidence[] {
  const def = definitionFor(skill);
  const out: ResumeSkillEvidence[] = [];
  for (const section of resumeSections(resumeText)) {
    for (const line of section.lines) {
      const matched = lineMentions(def, line);
      if (matched) out.push({ skill: def.name, category: 'other', source: section.source, sourceLabel: section.label, evidence: line.slice(0, 200), matchedText: matched, proficiency: section.source === 'skills' ? 'claimed' : 'demonstrated' });
    }
  }
  return out;
}

export function strongest(rows: ResumeSkillEvidence[]): SkillProficiency | null {
  if (rows.some((r) => ['project', 'experience', 'certification'].includes(r.source))) return 'demonstrated';
  return rows.length ? 'claimed' : null;
}

function rowsFromOldParse(skill: string, parsed: ParsedLike): ResumeSkillEvidence[] {
  // Resumes stored before evidence rows existed: use their lists of projects, experience and skills.
  const def = definitionFor(skill);
  const rows: ResumeSkillEvidence[] = [];
  const add = (source: ResumeSkillEvidence['source'], label: string, line: string) => {
    const matched = lineMentions(def, line);
    if (matched) rows.push({ skill: def.name, category: def.category, source, sourceLabel: label, evidence: line, matchedText: matched });
  };
  for (const s of parsed?.skills ?? []) if (definitionFor(s.skill).name === def.name) rows.push({ skill: def.name, category: def.category, source: 'skills', sourceLabel: 'Technical Skills', evidence: s.evidence, matchedText: s.skill });
  for (const p of parsed?.projects ?? []) add('project', 'Projects', p);
  for (const x of parsed?.experience ?? []) add('experience', 'Work Experience', x);
  return rows;
}

function evidenceForOne(skill: string, parsed: ParsedLike): SkillEvidence {
  const rows = parsed?.skillEvidence ? matchingEvidence(skill, parsed.skillEvidence) : rowsFromOldParse(skill, parsed);
  const counted = rows.filter((r) => countsAsEvidence(r, parsed));
  const learning = rows.filter((r) => r.proficiency === 'learning');
  return {
    skill,
    listed: counted.filter((r) => r.source === 'skills' || r.source === 'other'),
    projects: counted.filter((r) => r.source === 'project'),
    experience: counted.filter((r) => r.source === 'experience'),
    certifications: counted.filter((r) => r.source === 'certification'),
    mentionedElsewhere: rows.filter((r) => !counted.includes(r) && !learning.includes(r)),
    learning,
    proficiency: strongest(counted) ?? (learning.length ? 'learning' : null),
  };
}

/** Evidence for a listed requirement: every part of "HTML & CSS", any one of "Java or Python". */
export function skillEvidence(requirement: string, parsed: ParsedLike): SkillEvidence {
  const options = alternativeSkills(requirement);
  if (options) {
    const all = options.map((o) => evidenceForOne(o, parsed));
    const rank = { demonstrated: 3, claimed: 2, learning: 1 } as const;
    const best = [...all].sort((a, b) => (b.proficiency ? rank[b.proficiency] : 0) - (a.proficiency ? rank[a.proficiency] : 0))[0];
    return { ...best, skill: requirement };
  }
  const parts = definitionFor(requirement).allOf;
  if (!parts) return evidenceForOne(requirement, parsed);
  const all = parts.map((p) => evidenceForOne(p, parsed));
  const merge = (key: 'listed' | 'projects' | 'experience' | 'certifications' | 'mentionedElsewhere' | 'learning') => all.flatMap((e) => e[key]);
  const complete = all.every((e) => e.proficiency === 'claimed' || e.proficiency === 'demonstrated');
  return {
    skill: requirement,
    listed: complete ? merge('listed') : [],
    projects: complete ? merge('projects') : [],
    experience: complete ? merge('experience') : [],
    certifications: complete ? merge('certifications') : [],
    mentionedElsewhere: merge('mentionedElsewhere'),
    learning: merge('learning'),
    proficiency: complete ? (all.every((e) => e.proficiency === 'demonstrated') ? 'demonstrated' : 'claimed') : all.some((e) => e.learning.length) ? 'learning' : null,
  };
}
