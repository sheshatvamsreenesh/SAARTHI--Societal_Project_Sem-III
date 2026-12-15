'use client';

import React from 'react';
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
import { SkillVerificationEntry } from '../types/saarthi';

interface SkillReportPageProps {
  skillReport: SkillVerificationEntry[];
  onNavigate: (path: string) => void;
  /** Optional panel below the header (account plan & report download). */
  headerPanel?: React.ReactNode;
  summaryLabel?: string;
  /** Shown instead of sections 3 and 4 (the detailed analysis) when they are locked. */
  detailedLocked?: React.ReactNode;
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
}) => {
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
