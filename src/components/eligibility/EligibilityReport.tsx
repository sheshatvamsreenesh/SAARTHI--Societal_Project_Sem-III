'use client';

import React, { useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, HelpCircle, RefreshCw, XCircle } from 'lucide-react';
import { Button } from '../ui/Buttons';
import { SAMPLE_LEARNING_RESOURCES } from '../../data/demoData';
import { canonicalSkill, definitionFor } from '../../lib/skills/taxonomy';
import { EARLIER_CLARIFICATION_PREFIX, ELIGIBILITY_THRESHOLD_PERCENT, requiredSkillMatch } from '../../lib/eligibility/engine';
import type { EligibilityOverall, LearningResource, RequirementCheck } from '../../types/saarthi';

/* ------------------------------------------------------------------------ */
/* Requirement tile                                                          */
/* ------------------------------------------------------------------------ */

const TILE_STYLES: Record<RequirementCheck['status'], { tile: string; label: string; text: string }> = {
  Met: { tile: 'bg-[#F0FDF4] border-[#BBF7D0]', label: 'Found', text: 'text-[#15803D]' },
  Missing: { tile: 'bg-[#FEF2F2] border-[#FECACA]', label: 'Missing', text: 'text-[#B91C1C]' },
  Unclear: { tile: 'bg-[#FFFBEB] border-[#FDE68A]', label: 'Unclear', text: 'text-[#B45309]' },
};

/** Preferred items that are missing are shown neutrally: they never affect eligibility. */
const PREFERRED_MISSING = { tile: 'bg-[#F8FAFC] border-[#E6EDF4]', label: 'Not shown', text: 'text-[#65717D]' };

export const RequirementTile: React.FC<{
  check: RequirementCheck;
  clarification?: string;
  onClarify?: (requirementId: string, note: string) => Promise<string | null>;
}> = ({ check, clarification, onClarify }) => {
  const preferredMissing = check.status === 'Missing' && !check.blocking;
  const style = preferredMissing ? PREFERRED_MISSING : TILE_STYLES[check.status];
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(clarification ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const Icon = check.status === 'Met' ? CheckCircle2 : check.status === 'Missing' ? (preferredMissing ? HelpCircle : XCircle) : AlertTriangle;
  const items = check.evidenceItems?.length ? check.evidenceItems : check.evidence ? [{ source: check.evidenceSource ?? 'Resume', text: check.evidence }] : [];

  return (
    <div className={`p-3 rounded-lg border ${style.tile} space-y-1.5`} data-testid="requirement-tile" data-status={check.status}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-[#101820]">{check.requirement}</span>
        <span className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${style.text}`}>
          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
          {style.label}
        </span>
      </div>
      <p className="text-xs text-[#4B5865] leading-relaxed">{check.reason}</p>
      {items.length > 0 && (
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={`${item.source}-${item.text}`} className="text-xs text-[#4B5865] leading-relaxed">
              <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-white/80 border border-[#E6EDF4] text-[10px] font-semibold text-[#0B6BCB] uppercase tracking-wide">
                {item.source}
              </span>
              “{item.text}”
            </li>
          ))}
        </ul>
      )}
      {check.listingEvidence && check.category !== 'listing' && (
        <p className="text-[11px] text-[#65717D] leading-relaxed">
          <span className="font-semibold">From the listing:</span> “{check.listingEvidence}”
        </p>
      )}
      {check.category === 'listing' && check.listingEvidence && (
        <p className="text-[11px] text-[#65717D] leading-relaxed">
          <span className="font-semibold">Listing text available:</span> “{check.listingEvidence}”
        </p>
      )}
      {check.status === 'Unclear' && clarification && !editing && (
        <p className="text-xs text-[#101820] bg-white/70 border border-[#FDE68A] rounded px-2 py-1.5">
          <span className="font-semibold">Clarified by student (self-declared):</span> {clarification}
        </p>
      )}
      {check.status === 'Unclear' && onClarify && (
        <div className="space-y-1.5">
          {editing ? (
            <>
              <label className="sr-only" htmlFor={`clarify-${check.id}`}>
                Clarification for {check.requirement}
              </label>
              <textarea
                id={`clarify-${check.id}`}
                value={note}
                maxLength={400}
                rows={2}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Used it in my final-year project (not listed on resume)"
                className="w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-2.5 py-2 text-xs text-[#101820] focus:outline-none"
              />
              {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    const err = await onClarify(check.id, note);
                    setSaving(false);
                    setError(err);
                    if (!err) setEditing(false);
                  }}
                >
                  {saving ? 'Saving…' : 'Save Clarification'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-xs font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
            >
              {clarification ? 'Edit clarification' : 'Add clarification'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------------ */
/* Report                                                                    */
/* ------------------------------------------------------------------------ */

const BANNER: Record<'eligible' | 'not_eligible' | 'needs_clarification', { box: string; title: string; text: string; Icon: typeof CheckCircle2 }> = {
  eligible: { box: 'bg-[#F0FDF4] border-[#86EFAC]', title: 'Eligible', text: 'text-[#15803D]', Icon: CheckCircle2 },
  not_eligible: { box: 'bg-[#FEF2F2] border-[#FCA5A5]', title: 'Not Eligible', text: 'text-[#B91C1C]', Icon: XCircle },
  needs_clarification: { box: 'bg-[#FFFBEB] border-[#FCD34D]', title: 'Needs Clarification', text: 'text-[#B45309]', Icon: AlertTriangle },
};

function bannerKey(overall: EligibilityOverall): keyof typeof BANNER {
  if (overall === 'eligible') return 'eligible';
  if (overall === 'needs_clarification') return 'needs_clarification';
  return 'not_eligible';
}

function names(list: RequirementCheck[]): string {
  const items = list.map((r) => r.requirement);
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function countLine(label: string, list: RequirementCheck[], preferred = false): string | null {
  if (!list.length) return null;
  const found = list.filter((r) => r.status === 'Met').length;
  const missing = list.filter((r) => r.status === 'Missing').length;
  const unclear = list.filter((r) => r.status === 'Unclear').length;
  const parts = [`${found} found`];
  if (missing) parts.push(`${missing} ${preferred ? 'not shown' : 'missing'}`);
  if (unclear) parts.push(`${unclear} unclear`);
  return `${label}: ${list.length} (${parts.join(', ')})`;
}

/** Learning resources in SAARTHI that target a skill (no external or invented courses). */
export function resourcesForSkill(skill: string, resources: LearningResource[] = SAMPLE_LEARNING_RESOURCES): LearningResource[] {
  const def = definitionFor(skill);
  const wanted = new Set([def.name, ...(def.allOf ?? [])].map((s) => canonicalSkill(s).toLowerCase()));
  if (def.name === 'HTML & CSS') wanted.add('html & css');
  return resources.filter((r) => r.targetSkills.some((t) => wanted.has(canonicalSkill(t).toLowerCase()) || wanted.has(t.toLowerCase()))).slice(0, 3);
}

export const EligibilityReport: React.FC<{
  requirements: RequirementCheck[];
  overall: EligibilityOverall;
  clarifications: Record<string, string>;
  onClarify?: (requirementId: string, note: string) => Promise<string | null>;
  onNavigate: (path: string) => void;
  onReupload: () => void;
  listingKey: string;
}> = ({ requirements, overall, clarifications, onClarify, onNavigate, onReupload, listingKey }) => {
  const key = bannerKey(overall);
  const banner = BANNER[key];

  const skillChecks = requirements.filter((r) => (r.category ?? 'skill') === 'skill' && r.kind !== 'criterion');
  const mandatorySkills = skillChecks.filter((r) => (r.level ?? r.kind) === 'mandatory');
  const preferredSkills = skillChecks.filter((r) => (r.level ?? r.kind) === 'preferred');
  const mentionedSkills = requirements.filter((r) => r.category === 'skill' && r.level === 'unclear');
  const qualifications = requirements.filter((r) => ['education', 'experience', 'certification'].includes(r.category ?? ''));
  const otherCriteria = requirements.filter((r) => r.category === 'other' || r.category === 'listing' || (!r.category && r.kind === 'criterion'));

  const missingMandatory = requirements.filter((r) => r.blocking && r.status === 'Missing');
  const missingSkills = missingMandatory.filter((r) => (r.category ?? 'skill') === 'skill' && r.kind !== 'criterion');
  const unresolved = requirements.filter((r) => r.blocking && r.status === 'Unclear' && !clarifications[r.id]?.trim());
  const missingPreferred = requirements.filter((r) => !r.blocking && r.status === 'Missing');
  const found = requirements.filter((r) => r.status === 'Met');
  const explicitCount = requirements.filter((r) => r.category !== 'listing').length;
  const earlierNotes = Object.entries(clarifications).filter(([id, note]) => id.startsWith(EARLIER_CLARIFICATION_PREFIX) && note.trim());
  const appliedNotes = Object.keys(clarifications).filter((id) => !id.startsWith(EARLIER_CLARIFICATION_PREFIX) && clarifications[id]?.trim());

  const match = requiredSkillMatch(requirements);
  const otherOpen = requirements.filter((r) => r.blocking && r.status !== 'Met' && r.category !== 'skill' && r.category !== 'listing');

  const explanation =
    match.percent !== null
      ? `Required skills matched: ${match.matched.length} of ${match.total} (${match.percent}%). ${
          match.eligible ? `You meet the ${ELIGIBILITY_THRESHOLD_PERCENT}% needed for this role.` : `At least ${ELIGIBILITY_THRESHOLD_PERCENT}% is needed for this role.`
        }${match.missing.length ? ` Not found in your resume: ${match.missing.join(', ')}.` : ''}${
          otherOpen.length ? ` The employer also asks for: ${names(otherOpen)}. This does not change your skill match, but check that it applies to you.` : ''
        }`
      : key === 'eligible'
      ? `Your resume shows evidence for every mandatory requirement this listing states${appliedNotes.length ? ' (some items are self-declared clarifications)' : ''}.${missingPreferred.length ? ` Missing preferred skills (${names(missingPreferred)}) do not affect eligibility.` : ''}`
      : key === 'not_eligible'
      ? `${missingMandatory.length} mandatory requirement${missingMandatory.length === 1 ? ' is' : 's are'} not shown in your resume: ${names(missingMandatory)}.`
      : explicitCount === 0
      ? 'This listing does not state its requirements, so SAARTHI cannot decide eligibility from it.'
      : unresolved.length > 0 && unresolved.every((r) => r.category === 'listing')
      ? 'The listing does not state which requirements are mandatory, so eligibility cannot be confirmed. See “Requirements stated in the original listing” below.'
      : `${unresolved.length} item${unresolved.length === 1 ? '' : 's'} could not be confirmed from the listing or your resume: ${names(unresolved)}. Add a clarification or check the original listing.`;

  const counts = [
    countLine('Mandatory skills', mandatorySkills),
    countLine('Education, experience & certifications', qualifications),
    countLine('Other criteria', otherCriteria.filter((r) => r.category !== 'listing')),
    countLine('Preferred skills', preferredSkills, true),
    countLine('Mentioned without a stated requirement level', mentionedSkills),
  ].filter(Boolean);

  const groups: { title: string; note?: string; items: RequirementCheck[] }[] = [
    { title: 'Mandatory requirements', note: 'Skills the listing states as required.', items: mandatorySkills },
    { title: 'Education & experience', note: 'Qualifications, experience and certifications the listing asks for.', items: qualifications },
    { title: 'Other criteria', note: 'Criteria a resume cannot prove. Confirm them yourself.', items: otherCriteria },
    { title: 'Preferred requirements', note: 'Good to have. They never make you ineligible.', items: preferredSkills },
    { title: 'Mentioned in the listing (requirement level not stated)', note: 'The listing names these without saying whether they are required.', items: mentionedSkills },
  ];

  return (
    <div className="space-y-6">
      <div className={`rounded-xl border-2 p-4 ${banner.box}`} role="status" data-testid="eligibility-status" data-overall={key}>
        <div className="flex items-center gap-2">
          <banner.Icon className={`w-5 h-5 ${banner.text}`} aria-hidden="true" />
          <p className={`text-base font-bold ${banner.text}`}>{banner.title}</p>
        </div>
        <p className="text-sm text-[#101820] mt-1.5 leading-relaxed">{explanation}</p>
        {counts.length > 0 && (
          <ul className="mt-2 text-xs text-[#4B5865] space-y-0.5">
            {counts.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </div>

      {(missingSkills.length > 0 || missingPreferred.length > 0) && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#101820]">Missing skills</h3>
          <div className="flex flex-wrap gap-2">
            {missingSkills.map((r) => (
              <span key={r.id} className="px-2.5 py-1 text-xs font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] rounded">
                {r.requirement} · mandatory
              </span>
            ))}
            {missingPreferred.map((r) => (
              <span key={r.id} className="px-2.5 py-1 text-xs font-medium bg-[#F8FAFC] text-[#65717D] border border-[#E6EDF4] rounded">
                {r.requirement} · preferred
              </span>
            ))}
          </div>
        </div>
      )}

      {groups
        .filter((g) => g.items.length > 0)
        .map((group) => (
          <div key={group.title} className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#101820]">{group.title}</h3>
              {group.note && <p className="text-xs text-[#65717D]">{group.note}</p>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {group.items.map((check) => (
                <RequirementTile key={`${listingKey}-${check.id}`} check={check} clarification={clarifications[check.id]} onClarify={onClarify} />
              ))}
            </div>
          </div>
        ))}

      {earlierNotes.length > 0 && (
        <div className="rounded-lg border border-[#E6EDF4] bg-[#F8FAFC] p-3 space-y-1.5" data-testid="earlier-clarifications">
          <h3 className="text-sm font-semibold text-[#101820]">Your earlier clarifications</h3>
          <p className="text-xs text-[#65717D]">
            Kept from a previous check. They are not applied here because the item they refer to is now assessed from your resume or is no
            longer listed. Add a new clarification to any item marked Unclear if it still applies.
          </p>
          <ul className="space-y-1 text-xs text-[#4B5865]">
            {earlierNotes.map(([id, note]) => (
              <li key={id}>“{note}”</li>
            ))}
          </ul>
        </div>
      )}

      {found.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-[#101820]">Evidence used</h3>
          <ul className="space-y-1 text-xs text-[#4B5865]">
            {found.map((r) => (
              <li key={r.id}>
                <span className="font-semibold text-[#101820]">{r.requirement}:</span>{' '}
                {(r.evidenceItems?.map((i) => i.source) ?? [r.evidenceSource ?? 'Resume']).join(' · ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      {key === 'not_eligible' && missingMandatory.length > 0 && (
        <div className="rounded-xl border border-[#D8ECFF] bg-[#F8FBFF] p-4 space-y-3" data-testid="career-guidance">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#101820]">How to close the gap</h3>
          </div>
          <ul className="space-y-3">
            {missingMandatory.map((r) => {
              const resources = r.category === 'skill' || !r.category ? resourcesForSkill(r.requirement) : [];
              return (
                <li key={r.id} className="text-xs text-[#4B5865] space-y-1">
                  <p>
                    <span className="font-semibold text-[#101820]">{r.requirement}</span> — required because{' '}
                    {r.listingEvidence ? <>the listing says: “{r.listingEvidence}”</> : 'the listing states it as mandatory.'}
                  </p>
                  {resources.length > 0 ? (
                    <p>
                      SAARTHI learning resources:{' '}
                      {resources.map((res, i) => (
                        <span key={res.id}>
                          {i > 0 && ', '}
                          <span className="font-medium text-[#101820]">{res.title}</span> ({res.provider})
                        </span>
                      ))}
                    </p>
                  ) : (
                    r.category === 'skill' && <p>No SAARTHI learning resource covers this skill yet.</p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-[#65717D] leading-relaxed">
            Learning resources help you prepare; completing them does not guarantee eligibility. Once you have learned and used a skill (for
            example in a project), add it to your resume and upload the improved resume to check again.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => onNavigate('/dashboard/resources')}>
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Open Learning Resources</span>
            </Button>
            <Button size="sm" variant="outline" onClick={onReupload}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Upload Improved Resume</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
