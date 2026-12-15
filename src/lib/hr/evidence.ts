import type { AssessmentSkillResult, ParsedResume } from '../../types/saarthi';

export type SkillEvidenceLevel = {
  skill: string;
  /** Listed anywhere in the resume (skills section or text), with the line it was found on. */
  claimed: { evidence: string } | null;
  /** Mentioned in a project or experience entry of the resume. */
  supported: { evidence: string } | null;
  /** Assessment result for a skill tag with the same name, if any. */
  demonstrated: { correct: number; total: number; level: 'Demonstrated' | 'Needs Improvement' } | null;
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mentions(line: string, skill: string): boolean {
  const pattern = new RegExp(`(^|[^a-z0-9+#])${escapeRegExp(skill.toLowerCase())}($|[^a-z0-9+#])`, 'i');
  return pattern.test(line);
}

/**
 * Three separate kinds of evidence per skill, never merged into one score:
 * claimed in the resume, supported by project/experience lines, and shown in
 * assessments (same rule as the student Skill Report: all answers correct).
 */
export function classifySkillEvidence(
  skills: string[],
  parsed: Partial<ParsedResume> | null | undefined,
  assessments: { skillResults: Record<string, AssessmentSkillResult> | null }[]
): SkillEvidenceLevel[] {
  const resumeSkills = parsed?.skills ?? [];
  const evidenceLines = [...(parsed?.projects ?? []), ...(parsed?.experience ?? [])];
  const unique = Array.from(new Map(skills.filter(Boolean).map((s) => [s.toLowerCase(), s])).values());

  return unique.map((skill) => {
    const key = skill.toLowerCase();
    const claimedHit = resumeSkills.find((s) => s.skill.toLowerCase() === key);
    const supportedLine = evidenceLines.find((line) => mentions(line, skill));
    let demonstrated: SkillEvidenceLevel['demonstrated'] = null;
    for (const attempt of assessments) {
      const entry = Object.entries(attempt.skillResults ?? {}).find(([tag]) => tag.toLowerCase() === key);
      if (entry && entry[1].answered > 0) {
        const result = entry[1];
        demonstrated = {
          correct: result.correct,
          total: result.total,
          level: result.correct === result.total ? 'Demonstrated' : 'Needs Improvement',
        };
        break;
      }
    }
    return {
      skill,
      claimed: claimedHit ? { evidence: claimedHit.evidence } : null,
      supported: supportedLine ? { evidence: supportedLine } : null,
      demonstrated,
    };
  });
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
