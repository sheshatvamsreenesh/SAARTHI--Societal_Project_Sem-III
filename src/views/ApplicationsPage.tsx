'use client';

import React from 'react';
import { ArrowRight, ClipboardCheck, FileBarChart2, FileSearch } from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { EmptyState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { StudentApplication } from '../types/saarthi';

interface ApplicationsPageProps {
  applications: StudentApplication[];
  onNavigate: (path: string) => void;
  subtitle?: string;
}

export const ApplicationsPage: React.FC<ApplicationsPageProps> = ({
  applications,
  onNavigate,
  subtitle = 'Track each sample application across opportunity selection, resume eligibility matching, skill assessment, and verification reporting.',
}) => {
  const stageSteps = [
    'Opportunity Selected',
    'Resume Matched',
    'Assessment Pending',
    'Assessment Completed',
    'Skill Report Ready',
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#101820] tracking-tight">
            My Applications &amp; Progress
          </h1>
          <p className="text-sm text-[#65717D]">
            {subtitle}
          </p>
        </div>
        <Button size="sm" onClick={() => onNavigate('/dashboard/opportunities')}>
          <span>Find More Opportunities</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>

      {applications.length === 0 ? (
        <EmptyState
          title="No applications started yet"
          description="Browse opportunities and continue with a resume eligibility check to start tracking your career verification progress."
          actionLabel="Explore Opportunities"
          onAction={() => onNavigate('/dashboard/opportunities')}
        />
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const currentIndex = stageSteps.indexOf(app.currentStage);
            const eligTone =
              app.eligibilityStatus === 'Meets Baseline Eligibility'
                ? 'green'
                : app.eligibilityStatus === 'Partially Eligible' ||
                  app.eligibilityStatus === 'Needs Clarification'
                ? 'amber'
                : app.eligibilityStatus === 'Not Eligible'
                ? 'red'
                : 'neutral';

            return (
              <article
                key={app.id}
                className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-semibold text-[#101820]">
                        {app.roleTitle}
                      </h2>
                      <StatusBadge label={app.eligibilityStatus} tone={eligTone} />
                    </div>
                    <p className="text-sm text-[#65717D]">
                      {app.company} · {app.location} · {app.workMode} · {app.appliedDate}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigate(`/dashboard/resume?opp=${app.opportunityId}`)}
                    >
                      <FileSearch className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
                      <span>Resume Match</span>
                    </Button>
                    {app.assessmentStatus !== 'Completed' ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onNavigate(app.assessmentModuleId ? `/dashboard/assessments?module=${app.assessmentModuleId}&opp=${encodeURIComponent(app.opportunityId)}` : '/dashboard/assessments')}
                      >
                        <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Take Assessment</span>
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onNavigate('/dashboard/skill-report')}
                      >
                        <FileBarChart2 className="w-4 h-4" aria-hidden="true" />
                        <span>View Skill Report</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* 5-Stage Progress Bar */}
                <div className="pt-2 border-t border-[#E6EDF4]">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {stageSteps.map((stage, idx) => {
                      const reached = idx <= currentIndex;
                      return (
                        <div
                          key={stage}
                          className={`px-3 py-2 rounded-lg border text-xs ${
                            reached
                              ? 'bg-[#F1F9FF] border-[#D8ECFF] text-[#101820] font-semibold'
                              : 'bg-white border-[#E6EDF4] text-[#65717D]'
                          }`}
                        >
                          <span className="font-[family-name:var(--font-mono)] text-[10px] text-[#0788F9] block mb-0.5 tabular-nums">
                            0{idx + 1}
                          </span>
                          <span className="leading-tight block">{stage}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
