'use client';

import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { EmptyState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Opportunity } from '../types/saarthi';

interface OpportunityDetailsPageProps {
  opportunity: Opportunity | undefined;
  onBack: () => void;
  onContinueToResume: (opportunityId: string) => void;
  onStartAssessment: (moduleId: string) => void;
  insideDashboard?: boolean;
}

export const OpportunityDetailsPage: React.FC<OpportunityDetailsPageProps> = ({
  opportunity,
  onBack,
  onContinueToResume,
  onStartAssessment,
  insideDashboard = false,
}) => {
  if (!opportunity) {
    return (
      <div className="py-16 px-5">
        <EmptyState
          title="Opportunity not found"
          description="The selected sample opportunity could not be located. Return to the opportunities directory to browse available roles."
          actionLabel="Browse Opportunities"
          onAction={onBack}
        />
      </div>
    );
  }

  return (
    <div className={insideDashboard ? 'space-y-6' : 'max-w-[1160px] mx-auto px-5 sm:px-8 py-10 space-y-6'}>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#65717D] hover:text-[#101820] transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Opportunities</span>
      </button>

      {/* Main Header Card */}
      <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4 sm:gap-5">
          <div
            className="w-14 h-14 rounded-xl flex items-center justify-center font-[family-name:var(--font-display)] font-bold text-lg text-white shrink-0"
            style={{ backgroundColor: opportunity.companyAccent }}
            aria-hidden="true"
          >
            {opportunity.companyInitials}
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge label={opportunity.type} tone="blue" showIcon={false} />
              <span className="text-xs text-[#65717D]">{opportunity.postedLabel}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#101820] tracking-tight">
              {opportunity.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#65717D]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#101820]">
                <Building2 className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
                {opportunity.company}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
                {opportunity.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
                {opportunity.workMode}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
                Apply by {opportunity.deadlineLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
          <Button
            size="lg"
            onClick={() => onContinueToResume(opportunity.id)}
          >
            <span>Apply / Continue</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={() => onStartAssessment(opportunity.assessmentModuleId)}
          >
            <ClipboardCheck className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
            <span>Preview Skill Assessment</span>
          </Button>
        </div>
      </section>

      {/* Two-Column Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Details */}
        <div className="lg:col-span-8 space-y-6">
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-7 space-y-4">
            <h2 className="text-lg font-semibold text-[#101820]">Role Description</h2>
            <p className="text-sm sm:text-base text-[#65717D] leading-relaxed">
              {opportunity.summary}
            </p>
          </section>

          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-7 space-y-4">
            <h2 className="text-lg font-semibold text-[#101820]">Key Responsibilities</h2>
            <ul className="space-y-2.5">
              {opportunity.responsibilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-[#65717D] leading-relaxed">
                  <CheckCircle2 className="w-4 h-4 text-[#0788F9] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Clearly Distinguish Mandatory Skills vs Preferred Skills */}
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-7 space-y-6">
            <div>
              <h2 className="text-lg font-semibold text-[#101820] mb-1">
                Skill Requirements Breakdown
              </h2>
              <p className="text-xs text-[#65717D]">
                Mandatory skills are checked during baseline resume eligibility matching; preferred skills strengthen readiness.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="bg-[#FFFBEB]/60 border border-[#FDE68A] rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#101820]">
                    Mandatory Skills (Required)
                  </h3>
                </div>
                <ul className="space-y-2">
                  {opportunity.mandatorySkills.map((skill) => (
                    <li
                      key={skill}
                      className="text-sm font-medium text-[#101820] flex items-center justify-between bg-white border border-[#FDE68A]/70 rounded-lg px-3 py-2"
                    >
                      <span>{skill}</span>
                      <span className="text-[11px] font-semibold text-[#B45309]">Mandatory</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#101820]">
                    Preferred Skills (Good to Have)
                  </h3>
                </div>
                <ul className="space-y-2">
                  {opportunity.preferredSkills.map((skill) => (
                    <li
                      key={skill}
                      className="text-sm font-medium text-[#101820] flex items-center justify-between bg-white border border-[#D8ECFF] rounded-lg px-3 py-2"
                    >
                      <span>{skill}</span>
                      <span className="text-[11px] font-medium text-[#0788F9]">Preferred</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </div>

        {/* Right Criteria & Instructions */}
        <aside className="lg:col-span-4 space-y-6">
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#101820]">Eligibility Criteria</h2>
            <ul className="space-y-2.5 text-sm text-[#65717D] leading-relaxed">
              {opportunity.eligibilityCriteria.map((criterion) => (
                <li key={criterion} className="flex items-start gap-2">
                  <span className="text-[#0788F9] font-bold" aria-hidden="true">·</span>
                  <span>{criterion}</span>
                </li>
              ))}
            </ul>
            <div className="pt-3 border-t border-[#E6EDF4] text-xs text-[#65717D] space-y-1">
              <p>
                <strong className="text-[#101820]">Category:</strong> {opportunity.category}
              </p>
              <p>
                <strong className="text-[#101820]">Sector:</strong> {opportunity.companySector}
              </p>
              <p>
                <strong className="text-[#101820]">Track:</strong> {opportunity.stipendOrCtc}
              </p>
            </div>
          </section>

          <section className="bg-[#EFF8FF] border border-[#D8ECFF] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#101820]">
              Application Instructions
            </h2>
            <ol className="space-y-2.5 text-sm text-[#101820]">
              {opportunity.applicationInstructions.map((step, index) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="font-[family-name:var(--font-mono)] text-xs font-semibold text-[#0788F9] mt-0.5 tabular-nums">
                    0{index + 1}.
                  </span>
                  <span className="text-[#4B5865] leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
            <Button
              fullWidth
              onClick={() => onContinueToResume(opportunity.id)}
            >
              <span>Check Resume Eligibility</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
};
