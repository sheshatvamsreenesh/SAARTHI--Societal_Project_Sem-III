'use client';

import React from 'react';
import { ArrowRight, BookOpen, ClipboardCheck, Info } from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { ProgressBar } from '../components/ui/ProgressBar';
import { StatusBadge, type StatusTone } from '../components/ui/StatusBadge';
import { MIN_QUESTIONS_PER_SKILL } from '../lib/assessment/policy';
import { RESUME_EVIDENCE_LABELS, SKILL_LEVELS } from '../lib/skills/labels';
import { SkillVerificationEntry } from '../types/saarthi';

const LEVEL_TONES: Record<SkillVerificationEntry['demonstrationLevel'], StatusTone> = {
  Demonstrated: 'green',
  'Needs Improvement': 'amber',
  'Limited Evidence': 'blue',
  'Not Assessed': 'neutral',
};

interface SkillReportPageProps {
  skillReport: SkillVerificationEntry[];
  onNavigate: (path: string) => void;
  /** Optional panel below the header (account plan & report download). */
  headerPanel?: React.ReactNode;
  summaryLabel?: string;
  /** Shown in place of the skills needing improvement or not assessed when the detailed analysis is locked. */
  detailedLocked?: React.ReactNode;
  /** Optional section after the skill list (career plan). */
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

  const limitedSkills = skillReport.filter((s) => s.demonstrationLevel === 'Limited Evidence');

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

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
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
            <p className="text-xs text-[#65717D]">Limited Evidence</p>
            <p className="font-[family-name:var(--font-mono)] text-2xl font-bold text-[#101820] tabular-nums mt-1">
              {limitedSkills.length}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E6EDF4]">
            <p className="text-xs text-[#65717D]">Not Assessed</p>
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

      {/* One structured entry per skill */}
      <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-5" data-testid="skill-list">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#101820]">Skill by Skill</h2>
          <p className="text-xs text-[#65717D]">
            A skill needs at least {MIN_QUESTIONS_PER_SKILL} answered questions before it gets a level. Below that it shows Limited Evidence.
          </p>
        </div>
        {skillReport.length === 0 && (
          <p className="text-sm text-[#65717D]">No skills yet. Upload your resume or take an assessment to start your report.</p>
        )}
        {/* Free plan: gaps stay part of the locked detailed analysis, as before. */}
        {SKILL_LEVELS.filter((level) => !detailedLocked || level === 'Demonstrated' || level === 'Limited Evidence').map((level) => {
          const items = skillReport.filter((s) => s.demonstrationLevel === level);
          if (!items.length) return null;
          return (
            <div key={level} className="space-y-3">
              <h3 className="text-sm font-semibold text-[#101820]">
                {level} <span className="font-normal text-[#65717D]">({items.length})</span>
              </h3>
              <ul className="border border-[#E6EDF4] rounded-lg divide-y divide-[#E6EDF4]">
                {items.map((item) => (
                  <li key={item.skill} className="p-4 space-y-3" data-skill={item.skill}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-[#101820]">{item.skill}</span>
                      <StatusBadge label={item.demonstrationLevel} tone={LEVEL_TONES[item.demonstrationLevel]} />
                    </div>
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="col-span-2">
                        <dt className="text-[#65717D]">Resume evidence</dt>
                        <dd className="font-medium text-[#101820]">
                          {RESUME_EVIDENCE_LABELS[item.resumeEvidence ?? (item.claimedInResume ? 'claimed' : 'none')]}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#65717D]">Questions attempted</dt>
                        <dd className="font-medium text-[#101820] tabular-nums">{item.questionsAttempted ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-[#65717D]">Correct answers</dt>
                        <dd className="font-medium text-[#101820] tabular-nums">{item.correctAnswers ?? '—'}</dd>
                      </div>
                    </dl>
                    <p className="text-xs text-[#4B5865] leading-relaxed">
                      <span className="font-semibold text-[#101820]">Recommendation:</span> {item.recommendation ?? item.notes}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {detailedLocked && claimedSkills.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#101820]">Skills Claimed in Resume</h3>
            <div className="flex flex-wrap gap-2">
              {claimedSkills.map((item) => (
                <span key={item.skill} className="px-3 py-1.5 rounded-lg bg-[#F1F9FF] border border-[#D8ECFF] text-xs font-medium text-[#101820]">
                  {item.skill}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {detailedLocked}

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
