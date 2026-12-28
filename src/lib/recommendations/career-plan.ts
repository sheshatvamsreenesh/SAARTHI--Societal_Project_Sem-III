import type { AccountWorkspaceSnapshot } from '../../types/saarthi';
import { OVERALL_LABELS } from '../eligibility/engine';
import { assessmentTagsFor } from '../assessment/policy';
import { alternativeSkills, canonicalSkill } from '../skills/taxonomy';
import { accountSkillReport, latestChecks, resourcesForSkill } from '../workspace/derive';

/**
 * Career Preparation Plan (Premium). Built only from the student's own data:
 * assessment results, resume skills, eligibility checks, the assessment
 * catalogue and the learning resource catalogue. Nothing is invented: when
 * there is no evidence for a section it stays empty and says why.
 */

export interface PlanResource {
  id: string;
  title: string;
  provider: string;
  url: string;
}

export interface FocusSkill {
  skill: string;
  /** Evidence for why this skill is listed. */
  reasons: string[];
  resources: PlanResource[];
  module: { id: string; title: string } | null;
}

export interface VerifySkill {
  skill: string;
  module: { id: string; title: string };
}

export interface ClosestRole {
  opportunityId: string;
  title: string;
  company: string;
  statusLabel: string;
  met: number;
  required: number;
  missing: string[];
}

export interface CareerPlan {
  focusSkills: FocusSkill[];
  verifySkills: VerifySkill[];
  closestRoles: ClosestRole[];
  generatedAt: string;
}

const norm = (s: string) => s.trim().toLowerCase();

/** Same matching as the skill report: aliases and combined skills ("HTML5" → "HTML & CSS"). */
function resourcesFor(skill: string): PlanResource[] {
  return resourcesForSkill(skill).map((r) => ({ id: r.id, title: r.title, provider: r.provider, url: r.referenceUrl }));
}

function moduleFor(snapshot: AccountWorkspaceSnapshot, skill: string): { id: string; title: string } | null {
  const tags = (alternativeSkills(skill) ?? [skill]).flatMap(assessmentTagsFor).map(norm);
  const m = snapshot.modules.find((mod) => mod.skills.some((s) => tags.includes(norm(s))));
  return m ? { id: m.id, title: m.title } : null;
}

export function buildCareerPlan(snapshot: AccountWorkspaceSnapshot, now: Date = new Date()): CareerPlan {
  const report = accountSkillReport(snapshot);
  const focus = new Map<string, FocusSkill>();
  const add = (skill: string, reason: string) => {
    const key = norm(canonicalSkill(skill));
    const entry = focus.get(key) ?? { skill, reasons: [], resources: resourcesFor(skill), module: moduleFor(snapshot, skill) };
    if (!entry.reasons.includes(reason)) entry.reasons.push(reason);
    focus.set(key, entry);
  };

  // 1. Skills answered incorrectly in the latest assessment results.
  for (const entry of report) {
    if (entry.demonstrationLevel === 'Needs Improvement') {
      add(entry.skill, `Assessment: ${entry.observedAccuracyLabel.split(' · ')[0]} in ${entry.assessmentModule}`);
    }
  }

  // Results of the latest resume only (one per role), under the current matching rules.
  // A role with none of its mandatory skills met does not guide the plan when the student has a closer one.
  const latest = latestChecks(snapshot);
  const close = latest.filter((c) => c.requirements.some((r) => r.kind === 'mandatory' && (r.category ?? 'skill') === 'skill' && r.status === 'Met'));
  const checks = close.length ? close : latest;

  // 2. Mandatory skills missing from the resume in the student's eligibility checks.
  const missingCounts = new Map<string, { skill: string; roles: string[] }>();
  for (const check of checks) {
    for (const req of check.requirements) {
      if (req.kind !== 'mandatory' || req.status !== 'Missing') continue;
      if ((req.category ?? 'skill') !== 'skill') continue;
      const key = norm(canonicalSkill(req.requirement));
      const item = missingCounts.get(key) ?? { skill: req.requirement, roles: [] };
      if (!item.roles.includes(check.opportunity.title)) item.roles.push(check.opportunity.title);
      missingCounts.set(key, item);
    }
  }
  for (const { skill, roles } of missingCounts.values()) {
    add(skill, `Required but not found in your resume for ${roles.length === 1 ? roles[0] : `${roles.length} checked roles`}`);
  }

  const focusSkills = Array.from(focus.values())
    .sort((a, b) => b.reasons.length - a.reasons.length || a.skill.localeCompare(b.skill))
    .slice(0, 8);

  // 3. Resume skills not yet verified, where an assessment covers them.
  const verifySkills: VerifySkill[] = [];
  for (const entry of report) {
    if (!entry.claimedInResume || (entry.demonstrationLevel !== 'Not Assessed' && entry.demonstrationLevel !== 'Limited Evidence')) continue;
    const module = moduleFor(snapshot, entry.skill);
    if (module) verifySkills.push({ skill: entry.skill, module });
  }

  // 4. Checked roles ordered by how many mandatory requirements are met.
  const closestRoles: ClosestRole[] = checks
    .map((check) => {
      const mandatory = check.requirements.filter((r) => r.kind === 'mandatory');
      return {
        opportunityId: check.opportunityId,
        title: check.opportunity.title,
        company: check.opportunity.company,
        statusLabel: OVERALL_LABELS[check.overall] ?? check.overall,
        met: mandatory.filter((r) => r.status === 'Met').length,
        required: mandatory.length,
        missing: mandatory.filter((r) => r.status === 'Missing').map((r) => r.requirement),
      };
    })
    .sort((a, b) => b.met / Math.max(1, b.required) - a.met / Math.max(1, a.required) || a.missing.length - b.missing.length)
    .slice(0, 3);

  return { focusSkills, verifySkills: verifySkills.slice(0, 8), closestRoles, generatedAt: now.toISOString() };
}
