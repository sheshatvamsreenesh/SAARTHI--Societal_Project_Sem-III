import type { AssessmentSkillResult, ParsedResume, RequirementCheck, ResumeSkillEvidence, SkillProficiency } from '../../types/saarthi';
import { assessmentTagsFor, skillLevel, skillPerformance, type SkillLevel } from '../assessment/policy';
import { skillEvidence } from '../skills/evidence';
import { alternativeSkills, isKnownSkill } from '../skills/taxonomy';

export type SkillEvidenceLevel = {
  /** Exactly as written in the opportunity. */
  skill: string;
  proficiency: SkillProficiency | null;
  claimed: { evidence: string } | null;
  /** Project and work experience lines that show the skill. */
  supported: { label: string; evidence: string }[];
  certifications: { label: string; evidence: string }[];
  /** Education, summary or similar: shown as context, not as proof. */
  mentioned: { label: string; evidence: string }[];
  learning: { evidence: string } | null;
  assessment: { correct: number; answered: number; level: SkillLevel; tags: string[] };
};

/** Section labels as written by the resume parser. */
const PROJECT_OR_WORK = /^(?:project|work|experience|internship)/i;
const CERTIFICATE = /^(?:certif|course|training)/i;

const rows = (list: ResumeSkillEvidence[]) =>
  Array.from(new Map(list.map((e) => [e.evidence, { label: e.sourceLabel, evidence: e.evidence }])).values()).slice(0, 2);

/**
 * Evidence per listed skill, from the same matching and assessment rules as the
 * student's eligibility report, skill report and PDF. One row per listed skill,
 * in the opportunity's own wording. A custom skill outside the skill list is found by
 * reading the resume text, which recruiters do not receive, so its evidence comes
 * from the submitted eligibility result (`checks`).
 */
export function classifySkillEvidence(
  skills: string[],
  parsed: Partial<ParsedResume> | null | undefined,
  assessments: { moduleTitle?: string | null; submittedAt?: string | null; skillResults: Record<string, AssessmentSkillResult> | null }[],
  checks: RequirementCheck[] = []
): SkillEvidenceLevel[] {
  const performance = skillPerformance(
    assessments.map((a) => ({ moduleTitle: a.moduleTitle ?? null, submittedAt: a.submittedAt ?? '1970-01-01', skillResults: a.skillResults }))
  );
  const unique = Array.from(new Map(skills.filter((s) => s.trim()).map((s) => [s.trim().toLowerCase(), s.trim()])).values());

  return unique.map((skill) => {
    const evidence = skillEvidence(skill, parsed);
    const custom = isKnownSkill(skill) ? undefined : checks.find((c) => c.category === 'skill' && c.status === 'Met' && c.requirement.trim().toLowerCase() === skill.toLowerCase());
    const quoted = (custom?.evidenceItems ?? []).map((i) => ({ label: i.source, evidence: i.text }));
    const inProjects = quoted.filter((i) => PROJECT_OR_WORK.test(i.label));
    const inCertificates = quoted.filter((i) => CERTIFICATE.test(i.label));
    const listed = quoted.find((i) => !inProjects.includes(i) && !inCertificates.includes(i));
    const tags = (alternativeSkills(skill) ?? [skill]).flatMap(assessmentTagsFor);
    const wanted = new Set([skill, ...tags].map((t) => t.toLowerCase()));
    const results = performance.filter((p) => wanted.has(p.skill.toLowerCase()) && p.answered > 0);
    const answered = results.reduce((n, p) => n + p.answered, 0);
    const correct = results.reduce((n, p) => n + p.correct, 0);
    return {
      skill,
      proficiency: custom?.proficiency ?? evidence.proficiency,
      claimed: evidence.listed[0] ? { evidence: evidence.listed[0].evidence } : listed ? { evidence: listed.evidence } : null,
      supported: custom ? inProjects.slice(0, 2) : rows([...evidence.projects, ...evidence.experience]),
      certifications: custom ? inCertificates.slice(0, 2) : rows(evidence.certifications),
      mentioned: rows(evidence.mentionedElsewhere),
      learning: evidence.learning[0] ? { evidence: evidence.learning[0].evidence } : null,
      assessment: { answered, correct, level: skillLevel(answered, correct), tags: results.map((r) => r.skill) },
    };
  });
}

/** Rewrites a message written for the student ("Your resume shows…") for the recruiter. */
export function recruiterWording(message: string): string {
  const sentences = message.split(/(?<=[.!?])\s+/).map((s) =>
    /\badd (?:it|a clarification)\b/i.test(s) ? 'Confirm this with the candidate.' : s
  );
  return Array.from(new Set(sentences))
    .join(' ')
    .replace(/\bYour\b/g, 'The candidate’s')
    .replace(/\byour\b/g, 'the candidate’s')
    .replace(/\bYou have\b/g, 'The candidate has')
    .replace(/\byou have\b/g, 'the candidate has')
    .replace(/\byourself\b/g, 'directly')
    .replace(/\byou\b/g, 'the candidate')
    .replace(/\bYou\b/g, 'The candidate');
}

const ELIGIBILITY_RANK: Record<string, number> = {
  eligible: 0,
  partially_eligible: 1,
  needs_clarification: 2,
  not_eligible: 3,
};

/**
 * Transparent ordering (no AI ranking): automated eligibility result first,
 * then completed assessment percentage, then most recent application.
 */
export function compareCandidates(
  a: { eligibilityOverall: string | null; assessmentPercentage: number | null; appliedAt: string },
  b: { eligibilityOverall: string | null; assessmentPercentage: number | null; appliedAt: string }
): number {
  const ra = a.eligibilityOverall ? ELIGIBILITY_RANK[a.eligibilityOverall] ?? 4 : 4;
  const rb = b.eligibilityOverall ? ELIGIBILITY_RANK[b.eligibilityOverall] ?? 4 : 4;
  if (ra !== rb) return ra - rb;
  const pa = a.assessmentPercentage ?? -1;
  const pb = b.assessmentPercentage ?? -1;
  if (pa !== pb) return pb - pa;
  return b.appliedAt.localeCompare(a.appliedAt);
}
