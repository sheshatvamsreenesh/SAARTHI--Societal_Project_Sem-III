'use client';

import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileBarChart2,
  FileText,
  Sparkles,
  Upload,
} from 'lucide-react';
import { OpportunityCard } from '../components/OpportunityCard';
import { Button } from '../components/ui/Buttons';
import { ProgressBar } from '../components/ui/ProgressBar';
import { StatusBadge } from '../components/ui/StatusBadge';
import {
  AssessmentModule,
  Opportunity,
  ResumeFileDetails,
  SkillVerificationEntry,
  StudentApplication,
  StudentProfile,
} from '../types/saarthi';

/** Real data for the signed-in student. */
export interface DashboardAccountSummary {
  firstName: string;
  planLabel: string;
  stepsDone: [boolean, boolean, boolean, boolean];
  activity: { id: string; title: string; meta: string; target: string }[];
  savedOpportunities: Opportunity[];
  onSelectOpportunity: (opportunity: Opportunity) => void;
  loadError: string | null;
}

interface DashboardOverviewProps {
  studentProfile: StudentProfile;
  profileCompletion: number;
  opportunities: Opportunity[];
  applications: StudentApplication[];
  assessments: AssessmentModule[];
  skillReport: SkillVerificationEntry[];
  resumeFile: ResumeFileDetails | null;
  onNavigate: (path: string) => void;
  account?: DashboardAccountSummary;
  /** Optional plan card and Premium features list (signed-in accounts). */
  planSection?: React.ReactNode;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  studentProfile,
  profileCompletion,
  opportunities,
  applications,
  assessments,
  skillReport,
  resumeFile,
  onNavigate,
  account,
  planSection,
}) => {
  const workflowStages = [
    {
      step: '01',
      label: 'Opportunity Selected',
      done: applications.length > 0,
      actionPath: '/dashboard/opportunities',
    },
    {
      step: '02',
      label: 'Resume & Eligibility',
      done: Boolean(resumeFile),
      actionPath: '/dashboard/resume',
    },
    {
      step: '03',
      label: 'Skill Assessment',
      done: assessments.some((a) => a.status === 'Completed'),
      actionPath: '/dashboard/assessments',
    },
    {
      step: '04',
      label: 'Verification Report',
      done: skillReport.some((s) => s.demonstrationLevel === 'Demonstrated'),
      actionPath: '/dashboard/skill-report',
    },
  ];
  if (account) {
    workflowStages.forEach((stage, i) => {
      stage.done = account.stepsDone[i];
    });
  }

  const demonstratedCount = skillReport.filter(
    (s) => s.demonstrationLevel === 'Demonstrated'
  ).length;
  const improveCount = skillReport.filter(
    (s) => s.demonstrationLevel === 'Needs Improvement'
  ).length;
  const limitedCount = skillReport.filter((s) => s.demonstrationLevel === 'Limited Evidence').length;
  const pendingCount = skillReport.filter(
    (s) => s.demonstrationLevel === 'Not Assessed'
  ).length;

  const upcomingAssessments = assessments.filter((a) => a.status !== 'Completed');
  const recommendedOpportunities =
    account && account.savedOpportunities.length ? account.savedOpportunities.slice(0, 3) : opportunities.slice(0, 3);

  const demoActivity = [
    {
      id: 'act-1',
      title: 'SQL, Data Analysis & Reasoning Module marked completed (Demo)',
      meta: 'Skill Verification · Sample record',
      target: '/dashboard/skill-report',
    },
    {
      id: 'act-2',
      title: 'Junior Frontend Engineer — Eligibility compared against resume',
      meta: 'Navisys Digital Labs · Missing 1 mandatory skill (TypeScript)',
      target: '/dashboard/resume',
    },
    {
      id: 'act-3',
      title: resumeFile
        ? `Resume active: ${resumeFile.fileName}`
        : 'No custom resume uploaded yet — using sample student resume',
      meta: resumeFile ? resumeFile.uploadedAt : 'Upload a PDF to test matching',
      target: '/dashboard/resume',
    },
  ];
  const recentActivity = account ? account.activity : demoActivity;

  return (
    <div className="space-y-7">
      {/* B. Welcome Section */}
      <section className="bg-[#EFF8FF] border border-[#D8ECFF] rounded-xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101820] tracking-tight">
            Welcome back, {account ? account.firstName || 'Student' : 'Student'}!
          </h1>
          <p className="text-sm sm:text-base text-[#65717D]">
            {account
              ? `Explore opportunities and track your career readiness. Plan: ${account.planLabel}.`
              : `Explore opportunities and track your career readiness. Demonstration workspace for ${studentProfile.fullName}.`}
          </p>
          {account?.loadError && (
            <p role="alert" className="text-xs text-[#B91C1C]">
              {account.loadError}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Button variant="outline" size="sm" onClick={() => onNavigate('/dashboard/resume')}>
            <Upload className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
            <span>Upload / Analyze Resume</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => onNavigate('/dashboard/opportunities')}>
            <span>Browse Opportunities</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </section>

      {planSection}

      {/* C. Application Progress Tracker (Approved SAARTHI Workflow) */}
      <section className="bg-white border border-[#E6EDF4] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#101820]">
              Career Verification Progress Tracker
            </h2>
            <p className="text-xs text-[#65717D] mt-0.5">
              Follow the four-stage SAARTHI workflow from opportunity discovery to verified skill reporting.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard/applications')}
            className="text-xs font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer self-start sm:self-auto"
          >
            View all applications →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {workflowStages.map((stage) => (
            <button
              key={stage.step}
              type="button"
              onClick={() => onNavigate(stage.actionPath)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                stage.done
                  ? 'bg-[#F1F9FF] border-[#D8ECFF] hover:border-[#0788F9]'
                  : 'bg-white border-[#E6EDF4] hover:border-[#0788F9]/60'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-[family-name:var(--font-mono)] text-xs font-semibold text-[#0788F9] tabular-nums">
                  Step {stage.step}
                </span>
                {stage.done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" aria-hidden="true" />
                ) : (
                  <CalendarClock className="w-4 h-4 text-[#65717D]" aria-hidden="true" />
                )}
              </div>
              <p className="text-sm font-semibold text-[#101820]">{stage.label}</p>
              <p className="text-xs text-[#65717D] mt-1">
                {stage.done ? (account ? 'Completed' : 'Completed in demo') : 'Ready to proceed'}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* E. Profile Completion & F. Skill Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-[#E6EDF4] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#101820]">Profile Completion</h2>
              <StatusBadge
                label={profileCompletion === 100 ? 'Complete' : 'In Progress'}
                tone={profileCompletion === 100 ? 'green' : 'blue'}
              />
            </div>
            <p className="text-sm text-[#65717D]">
              Complete your educational details, skills list, and resume file for accurate opportunity eligibility checks.
            </p>
            <ProgressBar
              value={profileCompletion}
              label="Student Profile Readiness"
              tone={profileCompletion >= 85 ? 'green' : 'blue'}
            />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-[#E6EDF4]">
            <span className="text-xs text-[#65717D]">
              {[studentProfile.degree, studentProfile.branch].filter(Boolean).join(' · ') || 'Add your education details'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/profile')}
              className="text-xs font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
            >
              Edit Profile →
            </button>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E6EDF4] rounded-xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#101820]">Skill Readiness Summary</h2>
              <span className="text-xs text-[#65717D]">
                {account ? 'From your submitted assessments' : 'Sample Demonstration Data'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0]">
                <p className="font-[family-name:var(--font-mono)] text-xl font-bold text-[#15803D] tabular-nums">
                  {demonstratedCount}
                </p>
                <p className="text-xs font-medium text-[#166534] mt-0.5">
                  Demonstrated
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
                <p className="font-[family-name:var(--font-mono)] text-xl font-bold text-[#B45309] tabular-nums">
                  {improveCount}
                </p>
                <p className="text-xs font-medium text-[#92400E] mt-0.5">
                  Needs Improvement
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E6EDF4]">
                <p className="font-[family-name:var(--font-mono)] text-xl font-bold text-[#101820] tabular-nums">
                  {limitedCount}
                </p>
                <p className="text-xs font-medium text-[#65717D] mt-0.5">
                  Limited Evidence
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#F1F9FF] border border-[#D8ECFF]">
                <p className="font-[family-name:var(--font-mono)] text-xl font-bold text-[#0788F9] tabular-nums">
                  {pendingCount}
                </p>
                <p className="text-xs font-medium text-[#101820] mt-0.5">
                  Not Assessed
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E6EDF4]">
            <span className="text-xs text-[#65717D]">
              Resume claims are verified separately through assessment modules.
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/skill-report')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
            >
              <FileBarChart2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Skill Report →</span>
            </button>
          </div>
        </section>
      </div>

      {/* D. Recommended Opportunities */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#101820]">
              {account && account.savedOpportunities.length ? 'Saved Opportunities' : 'Recommended Opportunities (Sample)'}
            </h2>
            <p className="text-xs text-[#65717D]">
              {account
                ? account.savedOpportunities.length
                  ? 'Opportunities you saved, with their original source.'
                  : 'Save opportunities from the listings to see them here.'
                : `Aligned with your listed career interest in ${studentProfile.careerGoal}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard/opportunities')}
            className="text-xs sm:text-sm font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
          >
            Browse all →
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {recommendedOpportunities.map((opp) => (
            <OpportunityCard
              key={opp.id}
              opportunity={opp}
              onSelect={(id) => (account ? account.onSelectOpportunity(opp) : onNavigate(`/opportunities/${id}`))}
            />
          ))}
        </div>
      </section>

      {/* G. Upcoming Assessments & H. Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#101820]">
              {account ? 'Upcoming Assessments & Retests' : 'Upcoming Assessments'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/assessments')}
              className="text-xs font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
            >
              Assessment center →
            </button>
          </div>

          <div className="space-y-3">
            {upcomingAssessments.map((mod) => (
              <div
                key={mod.id}
                className="p-4 rounded-lg border border-[#E6EDF4] bg-[#F8FBFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-[#0788F9] shrink-0" aria-hidden="true" />
                    <p className="text-sm font-semibold text-[#101820] truncate">{mod.title}</p>
                  </div>
                  <p className="text-xs text-[#65717D]">
                    {mod.totalQuestions} questions · {mod.durationMinutes} mins · {mod.scheduledLabel}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onNavigate(`/dashboard/assessments?module=${mod.id}`)}
                >
                  Open Module
                </Button>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#101820]">Recent Activity</h2>
            <span className="text-xs text-[#65717D]">{account ? 'Your Saved Activity' : 'Demo Workspace Log'}</span>
          </div>

          {recentActivity.length === 0 && (
            <p className="text-sm text-[#65717D]">
              No activity yet. Upload your resume or take an assessment to get started.
            </p>
          )}

          <div className="divide-y divide-[#E6EDF4]">
            {recentActivity.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onNavigate(act.target)}
                className="w-full text-left py-3.5 first:pt-1 last:pb-1 flex items-start gap-3 hover:bg-[#F1F9FF]/50 rounded-md px-1 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-lg bg-[#EFF8FF] text-[#0788F9] flex items-center justify-center shrink-0 mt-0.5">
                  <FileText className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#101820]">{act.title}</p>
                  <p className="text-xs text-[#65717D] mt-0.5">{act.meta}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
