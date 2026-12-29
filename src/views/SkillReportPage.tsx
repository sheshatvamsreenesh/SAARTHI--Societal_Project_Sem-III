'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Info,
  MinusCircle,
} from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { ProgressBar } from '../components/ui/ProgressBar';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ELIGIBILITY_THRESHOLD_PERCENT, requiredSkillMatch } from '../lib/eligibility/engine';
import { youtubeSearchUrl } from '../lib/learning/youtube';
import type { EligibilityResult, SkillVerificationEntry } from '../types/saarthi';

/** Numbered section heading, so the report reads in a fixed order. */
const SectionTitle: React.FC<{ step: number; title: string; note: string }> = ({ step, title, note }) => (
  <div className="flex items-start gap-3 pt-2">
    <span className="w-7 h-7 shrink-0 rounded-full bg-[#0788F9] text-white text-sm font-bold flex items-center justify-center">{step}</span>
    <div>
      <h2 className="text-lg font-bold text-[#101820] leading-7">{title}</h2>
      <p className="text-xs text-[#65717D]">{note}</p>
    </div>
  </div>
);

interface SkillReportPageProps {
  skillReport: SkillVerificationEntry[];
  onNavigate: (path: string) => void;
  /** Optional panel below the header (account plan & report download). */
  headerPanel?: React.ReactNode;
  summaryLabel?: string;
  /** Shown instead of sections 3 and 4 (the detailed analysis) when they are locked. */
  detailedLocked?: React.ReactNode;
  /** Role checks of the signed-in student, newest first. */
  eligibility?: EligibilityResult[];
  /** Optional section after the four verification sections (career plan). */
  extraSection?: React.ReactNode;
}

export const SkillReportPage: React.FC<SkillReportPageProps> = ({
  skillReport,
  onNavigate,
  headerPanel,
  summaryLabel = 'Assessment Summary (Demonstration Workspace)',
  detailedLocked,
  extraSection,
  eligibility = [],
}) => {
  const [roleId, setRoleId] = useState('');
  const role = eligibility.find((e) => e.opportunityId === roleId) ?? eligibility[0];
  const match = role ? requiredSkillMatch(role.requirements) : null;
  const requiredChecks = (role?.requirements ?? []).filter((q) => q.category === 'skill' && q.level === 'mandatory');
  const matchedChecks = requiredChecks.filter((q) => q.status === 'Met');
  const missingChecks = requiredChecks.filter((q) => q.status !== 'Met');
  const claimedSkills = skillReport.filter((s) => s.claimedInResume);
  const demonstratedSkills = skillReport.filter(
    (s) => s.demonstrationLevel === 'Demonstrated'
  );
  const needsImprovementSkills = skillReport.filter(
    (s) => s.demonstrationLevel === 'Needs Improvement'
  );
  const notAssessedSkills = skillReport.filter(
    (s) => s.demonstrationLevel === 'Not Assessed'
  );

  const assessedTotal = demonstratedSkills.length + needsImprovementSkills.length;
  const verificationCoverage = Math.round(
    (assessedTotal / Math.max(1, skillReport.length)) * 100
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#101820] tracking-tight">
            Skill Verification Report
          </h1>
          <p className="text-sm text-[#65717D]">
            Transparent comparison between skills stated in your resume and skills demonstrated through SAARTHI assessments.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button variant="outline" size="sm" onClick={() => onNavigate('/dashboard/assessments')}>
            <ClipboardCheck className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
            <span>Assess More Skills</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => onNavigate('/dashboard/resources')}>
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Learning Resources</span>
          </Button>
        </div>
      </div>

      {headerPanel}

      {/* 1. Overall skill match */}
      <SectionTitle step={1} title="Overall Skill Match" note="Required skills of a role you checked, compared with your resume." />
      <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4" data-testid="report-match">
        {!role || !match ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#65717D]">No role checked yet. Compare your resume with a role to see your match.</p>
            <Button size="sm" variant="outline" onClick={() => onNavigate('/dashboard/opportunities')}>Find Opportunities</Button>
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <label htmlFor="report-role" className="text-xs text-[#65717D] block mb-1">Role</label>
                <select
                  id="report-role"
                  value={role.opportunityId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="w-full sm:w-96 bg-[#F8FBFF] border border-[#E6EDF4] rounded-lg px-3 py-2 text-sm text-[#101820]"
                >
                  {eligibility
                    .filter((e, i) => eligibility.findIndex((x) => x.opportunityId === e.opportunityId) === i)
                    .map((e) => (
                      <option key={e.opportunityId} value={e.opportunityId}>{e.opportunity.title} — {e.opportunity.company}</option>
                    ))}
                </select>
              </div>
              <StatusBadge
                label={match.percent === null ? 'Cannot be calculated' : match.eligible ? 'Eligible' : 'Not Eligible'}
                tone={match.percent === null ? 'neutral' : match.eligible ? 'green' : 'red'}
              />
            </div>
            {match.percent === null ? (
              <p className="text-sm text-[#65717D]">This listing does not state its required skills, so a match cannot be calculated.</p>
            ) : (
              <>
                <ProgressBar value={match.percent} label={`${match.matched.length} of ${match.total} required skills matched`} tone={match.eligible ? 'green' : 'blue'} />
                <p className="text-xs text-[#65717D]">At least {ELIGIBILITY_THRESHOLD_PERCENT}% is needed to be eligible.</p>
              </>
            )}
          </>
        )}
      </section>

      {role && match && match.percent !== null && (
        <>
          {/* 2. Matched skills */}
          <SectionTitle step={2} title="Matched Skills and Evidence" note="Where each required skill was found in your resume." />
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6" data-testid="report-matched">
            {matchedChecks.length === 0 ? (
              <p className="text-sm text-[#65717D]">None of the required skills were found in your resume.</p>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matchedChecks.map((q) => (
                  <li key={q.id} className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] space-y-1">
                    <p className="text-sm font-semibold text-[#101820]">{q.requirement}</p>
                    <p className="text-xs text-[#4B5865]">{q.evidenceSource ? `${q.evidenceSource}: ` : ''}“{q.evidence}”</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 3. Missing skills */}
          <SectionTitle step={3} title="Missing Skills" note="Required skills your resume does not clearly show." />
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6" data-testid="report-missing">
            {missingChecks.length === 0 ? (
              <p className="text-sm text-[#15803D]">No required skills are missing for this role.</p>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {missingChecks.map((q) => (
                  <li key={q.id} className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] space-y-1">
                    <p className="text-sm font-semibold text-[#101820]">{q.requirement}</p>
                    <p className="text-xs text-[#4B5865]">{q.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <SectionTitle step={role && match && match.percent !== null ? 4 : 2} title="Assessment Results" note="Skills you claimed compared with skills you demonstrated in SAARTHI assessments." />
      {/* Assessment Summary & Simple Visualisation */}
      <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#101820]">
            {summaryLabel}
          </h2>
          <span className="text-xs font-medium text-[#65717D]">
            {assessedTotal} of {skillReport.length} tracked skills evaluated
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#F1F9FF] border border-[#D8ECFF]">
            <p className="text-xs text-[#65717D]">Claimed in Resume</p>
            <p className="font-[family-name:var(--font-mono)] text-2xl font-bold text-[#0788F9] tabular-nums mt-1">
              {claimedSkills.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
            <p className="text-xs text-[#166534]">Demonstrated</p>
            <p className="font-[family-name:var(--font-mono)] text-2xl font-bold text-[#15803D] tabular-nums mt-1">
              {demonstratedSkills.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
            <p className="text-xs text-[#92400E]">Needs Improvement</p>
            <p className="font-[family-name:var(--font-mono)] text-2xl font-bold text-[#B45309] tabular-nums mt-1">
              {needsImprovementSkills.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E6EDF4]">
            <p className="text-xs text-[#65717D]">Not Yet Assessed</p>
            <p className="font-[family-name:var(--font-mono)] text-2xl font-bold text-[#101820] tabular-nums mt-1">
              {notAssessedSkills.length}
            </p>
          </div>
        </div>

        <ProgressBar
          value={verificationCoverage}
          label="Skill Verification Coverage"
          tone="blue"
        />
      </section>

      {/* Four Explicit Verification Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Skills Claimed in Resume */}
        <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#101820]">
              Skills Claimed in Resume
            </h2>
          </div>
          <p className="text-xs text-[#65717D]">
            Extracted from your uploaded or sample resume document prior to assessment verification.
          </p>
          <div className="flex flex-wrap gap-2">
            {claimedSkills.map((item) => (
              <span
                key={item.skill}
                className="px-3 py-1.5 rounded-lg bg-[#F1F9FF] border border-[#D8ECFF] text-xs font-medium text-[#101820]"
              >
                {item.skill}
              </span>
            ))}
          </div>
        </section>

        {/* 2. Skills Demonstrated Through Assessments */}
        <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#101820]">
              Skills Demonstrated Through Assessments
            </h2>
          </div>
          {demonstratedSkills.length === 0 && <p className="text-sm text-[#65717D]">No skills demonstrated yet. Take an assessment to add results here.</p>}
          <div className="space-y-3">
            {demonstratedSkills.map((item) => (
              <div
                key={item.skill}
                className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#101820]">{item.skill}</span>
                  <StatusBadge label="Demonstrated" tone="green" />
                </div>
                <p className="text-xs text-[#166534]">{item.observedAccuracyLabel}</p>
                <p className="text-xs text-[#65717D]">{item.notes}</p>
              </div>
            ))}
          </div>
        </section>

        {detailedLocked ? (
          <div className="lg:col-span-2">{detailedLocked}</div>
        ) : (
          <>
        {/* 3. Skills Requiring Improvement */}
        <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#101820]">
              Skills Requiring Improvement
            </h2>
          </div>
          {needsImprovementSkills.length === 0 ? (
            <p className="text-sm text-[#65717D]">
              No evaluated skills are currently flagged for improvement.
            </p>
          ) : (
            <div className="space-y-3">
              {needsImprovementSkills.map((item) => (
                <div
                  key={item.skill}
                  className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#101820]">{item.skill}</span>
                    <StatusBadge label="Needs Improvement" tone="amber" />
                  </div>
                  <p className="text-xs text-[#92400E]">{item.observedAccuracyLabel}</p>
                  <p className="text-xs text-[#65717D]">{item.notes}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4. Skills Not Assessed */}
        <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <MinusCircle className="w-4 h-4 text-[#65717D]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#101820]">
              Skills Not Assessed
            </h2>
          </div>
          <div className="space-y-3">
            {notAssessedSkills.map((item) => (
              <div
                key={item.skill}
                className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E6EDF4] flex items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-[#101820]">{item.skill}</p>
                  <p className="text-xs text-[#65717D] truncate">{item.notes}</p>
                </div>
                <StatusBadge label="Not Assessed" tone="neutral" />
              </div>
            ))}
          </div>
        </section>
          </>
        )}
      </div>

      <SectionTitle step={role && match && match.percent !== null ? 5 : 3} title="Improvement Recommendations" note="What to learn next, based on your missing skills and assessment answers." />
      {missingChecks.length > 0 && (
        <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-3" data-testid="report-recommend">
          <h3 className="text-base font-semibold text-[#101820]">Learn the missing skills</h3>
          <ul className="divide-y divide-[#E6EDF4]">
            {missingChecks.map((q) => (
              <li key={q.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-[#101820]">{q.requirement}</span>
                <a href={youtubeSearchUrl(q.requirement)} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#B91C1C] hover:underline">
                  Search YouTube
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {extraSection}

      {/* Recommended Learning Areas */}
      <section className="bg-[#EFF8FF] border border-[#D8ECFF] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-base font-semibold text-[#101820]">
            Recommended Learning Areas
          </h2>
          <p className="text-sm text-[#4B5865] leading-relaxed">
            {needsImprovementSkills.length > 0 ? (
              <>
                Focus on{' '}
                {needsImprovementSkills.slice(0, 3).map((item, i, list) => (
                  <React.Fragment key={item.skill}>
                    <strong>{item.skill}</strong>
                    {i < list.length - 2 ? ', ' : i === list.length - 2 ? ' and ' : ''}
                  </React.Fragment>
                ))}
                , the skills your assessments flagged for improvement.
              </>
            ) : demonstratedSkills.length > 0 ? (
              'No assessed skill is flagged for improvement. Keep practising, and assess the skills not yet verified.'
            ) : (
              'Take an assessment to find out which skills to focus on. Learning resources are available for every skill area.'
            )}
          </p>
        </div>
        <Button onClick={() => onNavigate('/dashboard/resources')} className="shrink-0">
          <span>Open Learning Resources</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Button>
      </section>

      {/* Honest Outcome Disclaimer */}
      <div className="bg-white border border-[#E6EDF4] rounded-xl p-4 flex items-start gap-3 text-xs text-[#65717D] leading-relaxed">
        <Info className="w-4 h-4 text-[#0788F9] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Important Notice:</strong> Assessment results reflect observed performance within SAARTHI verification modules to support your career preparation. Completing an assessment does not guarantee employment, shortlisting, or company selection.
        </p>
      </div>
    </div>
  );
};
