'use client';

import React from 'react';
import { ArrowRight, ClipboardCheck, FileBarChart2, FileSearch } from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { EmptyState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { eligibilityStatusLabel } from '../lib/eligibility/engine';
import { formatDateTime } from '../lib/workspace/derive';
import { RECRUITMENT_TONES } from '../components/hr/hrUi';
import { StudentApplication } from '../types/saarthi';

interface ApplicationsPageProps {
  applications: StudentApplication[];
  onNavigate: (path: string) => void;
  subtitle?: string;
  /** Signed-in accounts: show whether each application was submitted. */
  tracksSubmission?: boolean;
}

export const ApplicationsPage: React.FC<ApplicationsPageProps> = ({
  applications,
  onNavigate,
  tracksSubmission = false,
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
          title="No applications yet"
          description="Open an opportunity, check your resume against it and press Submit Application. Checking eligibility alone never submits an application."
          actionLabel="Explore Opportunities"
          onAction={() => onNavigate('/dashboard/opportunities')}
        />
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const currentIndex = stageSteps.indexOf(app.currentStage);
            const eligLabel = eligibilityStatusLabel(app.eligibilityStatus);
            const eligTone =
              app.eligibilityStatus === 'Meets Baseline Eligibility'
                ? 'green'
                : app.eligibilityStatus === 'Partially Eligible' ||
                  app.eligibilityStatus === 'Needs Clarification'
                ? 'amber'
                : app.eligibilityStatus === 'Not Eligible'
                ? 'red'
                : 'neutral';
            const isExternal = app.source === 'jooble';
            const submittedOn = app.submittedAt ? formatDateTime(app.submittedAt) : '';
            const interview = app.recruitment?.status === 'Interview Scheduled' ? app.recruitment : null;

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
                      {tracksSubmission && (
                        <StatusBadge
                          label={app.submittedAt ? (isExternal ? 'Marked as Applied' : 'Submitted') : 'Not Submitted'}
                          tone={app.submittedAt ? 'green' : 'neutral'}
                        />
                      )}
                      {app.isDemo && <StatusBadge label="Demo" tone="amber" showIcon={false} />}
                      <StatusBadge label={app.submittedAt ? `Submitted result: ${eligLabel}` : eligLabel} tone={eligTone} />
                    </div>
                    <p className="text-sm text-[#65717D]">
                      {app.company} · {app.location} · {app.workMode} · {app.submittedAt ? '' : tracksSubmission ? 'Started ' : ''}{app.appliedDate}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigate(`/dashboard/resume?opp=${app.opportunityId}`)}
                    >
                      <FileSearch className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
                      <span>{app.submittedAt ? 'Current Resume Match' : 'Resume Match'}</span>
                    </Button>
                    {tracksSubmission && !app.submittedAt && (
                      <Button variant="primary" size="sm" onClick={() => onNavigate(`/dashboard/opportunities/${app.opportunityId}/`)}>
                        <span>Review &amp; Submit</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    )}
                    {app.assessmentStatus !== 'Completed' ? (
                      <Button
                        variant={tracksSubmission && !app.submittedAt ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={() =>
                          onNavigate(
                            app.moduleId
                              ? `/dashboard/assessments?module=${app.moduleId}&opp=${encodeURIComponent(app.opportunityId)}`
                              : '/dashboard/assessments'
                          )
                        }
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

                {app.submittedAt && (
                  <div className="rounded-lg border border-[#E6EDF4] bg-[#F8FBFF] p-4 space-y-2 text-xs text-[#4B5865]">
                    {app.submission?.legacy ? (
                      <p>Recorded on {submittedOn}, before SAARTHI asked for a separate Submit step. The employer sees the details stored at that time.</p>
                    ) : isExternal ? (
                      <p>You marked this role as applied on {submittedOn}. SAARTHI did not send anything; follow up on the original site.</p>
                    ) : (
                      <p>
                        Submitted on {submittedOn}
                        {app.submission?.resumeFileName ? ` with ${app.submission.resumeFileName}` : ''}
                        {app.submission?.assessment
                          ? ` · assessment ${app.submission.assessment.score}/${app.submission.assessment.total} (${Math.round(app.submission.assessment.percentage)}%)`
                          : ' · no assessment result yet'}
                        . A newer resume does not change this record.
                      </p>
                    )}
                    {app.recruitment && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6EDF4]" data-testid="recruitment-status">
                        <span className="font-semibold text-[#101820]">Recruitment status</span>
                        <StatusBadge label={app.recruitment.status} tone={RECRUITMENT_TONES[app.recruitment.status] ?? 'neutral'} showIcon={false} />
                        {app.recruitment.updatedAt && <span>Updated {formatDateTime(app.recruitment.updatedAt)}</span>}
                      </div>
                    )}
                    {interview && (
                      <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[#101820] space-y-1" data-testid="interview-details">
                        <p className="font-semibold">Interview: {interview.interviewAt ? `${formatDateTime(interview.interviewAt)} IST` : 'time to be confirmed'}</p>
                        {/^https?:\/\//i.test(interview.interviewLink) && (
                          <p className="break-all">
                            Meeting link:{' '}
                            <a href={interview.interviewLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0788F9] hover:text-[#0572D4]">
                              {interview.interviewLink}
                            </a>
                          </p>
                        )}
                        {interview.interviewVenue && <p>Venue: {interview.interviewVenue}</p>}
                      </div>
                    )}
                  </div>
                )}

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
