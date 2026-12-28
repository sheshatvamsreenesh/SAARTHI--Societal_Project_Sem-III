'use client';

import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Bookmark,
  BookmarkCheck,
  ClipboardCheck,
  ExternalLink,
  MapPin,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../components/ui/Buttons';
import { EmptyState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { CYBERCRIME_RESOURCES, safeApplyReport } from '../lib/opportunities/safe-apply';
import { isDemoListing } from '../lib/opportunities/catalog';
import type { AssessmentAccess } from '../lib/workspace/derive';
import { FormattedText } from '../components/ui/FormattedText';
import { Opportunity } from '../types/saarthi';

interface OpportunityDetailsPageProps {
  opportunity: Opportunity | undefined;
  onBack: () => void;
  onContinueToResume: (opportunityId: string) => void;
  /** Opens the confirmation screen (signed-in students). Never submits by itself. */
  onApply?: () => void;
  /** Set once an application has been submitted. */
  submittedLabel?: string | null;
  /** Whether this role's assessment is open to the signed-in student. */
  assessment?: AssessmentAccess | null;
  onStartAssessment: (moduleId: string) => void;
  insideDashboard?: boolean;
  isSaved?: boolean;
  onToggleSave?: () => void;
  saveError?: string | null;
}

export const OpportunityDetailsPage: React.FC<OpportunityDetailsPageProps> = ({
  opportunity,
  onBack,
  onContinueToResume,
  onStartAssessment,
  onApply,
  submittedLabel = null,
  assessment = null,
  insideDashboard = false,
  isSaved = false,
  onToggleSave,
  saveError = null,
}) => {
  if (!opportunity) {
    return (
      <div className="py-16 px-5">
        <EmptyState
          title="Opportunity not found"
          description="The selected opportunity could not be located. Live listings are refreshed periodically and may have expired. Return to the opportunities directory to browse available roles."
          actionLabel="Browse Opportunities"
          onAction={onBack}
        />
      </div>
    );
  }

  const isLive = opportunity.source === 'jooble';
  const isCompany = opportunity.source === 'company';
  const safety = safeApplyReport(opportunity);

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
              {isDemoListing(opportunity) && <StatusBadge label="Demo" tone="amber" showIcon={false} />}
              {opportunity.closed && <StatusBadge label="Closed" tone="red" showIcon={false} />}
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
                {isLive || isCompany ? opportunity.deadlineLabel : `Apply by ${opportunity.deadlineLabel}`}
              </span>
              {(isLive || isCompany) && (
                <span className="inline-flex items-center gap-1.5">
                  {opportunity.stipendOrCtc}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
          <Button
            size="lg"
            onClick={() => onContinueToResume(opportunity.id)}
          >
            <span>Check Resume Eligibility</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
          {submittedLabel ? (
            <StatusBadge label={submittedLabel} tone="green" />
          ) : (
            onApply &&
            !opportunity.closed && (
              <Button variant="secondary" size="md" onClick={onApply}>
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{isLive ? 'Mark as Applied' : 'Submit Application'}</span>
              </Button>
            )
          )}
          {opportunity.assessmentModuleId && (
            <Button
              variant="outline"
              size="md"
              disabled={Boolean(assessment && !assessment.allowed)}
              aria-describedby={assessment && !assessment.allowed ? 'assessment-access' : undefined}
              onClick={() => onStartAssessment(opportunity.assessmentModuleId)}
            >
              <ClipboardCheck className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
              <span>{assessment?.allowed ? 'Take Skill Assessment' : 'Skill Assessment'}</span>
            </Button>
          )}
          {opportunity.assessmentModuleId && assessment && !assessment.allowed && (
            <p id="assessment-access" className={`text-xs max-w-[240px] ${assessment.state === 'not_eligible' ? 'text-[#B91C1C]' : 'text-[#65717D]'}`}>
              {assessment.message}
            </p>
          )}
          {isLive && opportunity.originalUrl && (
            <a
              href={opportunity.originalUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#101820] bg-white border border-[#E6EDF4] hover:border-[#0788F9] rounded-lg transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
              <span>View Original Listing</span>
            </a>
          )}
          {onToggleSave && (
            <Button variant="outline" size="md" onClick={onToggleSave} aria-pressed={isSaved}>
              {isSaved ? (
                <BookmarkCheck className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
              ) : (
                <Bookmark className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
              )}
              <span>{isSaved ? 'Saved' : 'Save Opportunity'}</span>
            </Button>
          )}
          {saveError && (
            <p role="alert" className="text-xs text-[#B91C1C] max-w-[220px]">
              {saveError}
            </p>
          )}
        </div>
      </section>

      {/* Two-Column Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Details */}
        <div className="lg:col-span-8 space-y-6">
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 sm:p-7 space-y-4">
            <h2 className="text-lg font-semibold text-[#101820]">Role Description</h2>
            <FormattedText text={opportunity.summary} className="text-sm sm:text-base text-[#65717D] leading-relaxed" />
            {opportunity.isDemo ? (
              <p className="text-xs text-[#92400E]">
                Demo listing: {opportunity.company} is an invented company used to demonstrate SAARTHI. It is not a real or verified employer.
              </p>
            ) : isCompany && (
              <p className="text-xs text-[#15803D]">
                Posted directly on SAARTHI by {opportunity.company}, a company approved by SAARTHI. The employer receives your
                details only after you press Submit Application and confirm what is shared.
              </p>
            )}
            {isLive && (
              <p className="text-xs text-[#65717D]">
                Listing excerpt from {opportunity.sourceName || 'Jooble'} via Jooble India. Read the full description on the
                original listing before applying.
              </p>
            )}
          </section>

          {opportunity.responsibilities.length > 0 && (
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
          )}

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
                  {opportunity.mandatorySkills.length === 0 && (
                    <li className="text-xs text-[#65717D]">The listing text does not state any skill as required.</li>
                  )}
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
                  {opportunity.preferredSkills.length === 0 && (
                    <li className="text-xs text-[#65717D]">Not stated in the listing.</li>
                  )}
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
            {(opportunity.mentionedSkills?.length ?? 0) > 0 && (
              <div className="bg-[#F8FAFC] border border-[#E6EDF4] rounded-xl p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[#101820]">Mentioned in the listing (requirement level not stated)</h3>
                <p className="text-xs text-[#65717D]">The listing names these without saying whether they are required. Check the original listing.</p>
                <div className="flex flex-wrap gap-2">
                  {opportunity.mentionedSkills!.map((skill) => (
                    <span key={skill} className="px-2.5 py-1 text-xs font-medium bg-white text-[#101820] border border-[#E6EDF4] rounded">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Criteria & Instructions */}
        <aside className="lg:col-span-4 space-y-6">
          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#101820]">Eligibility Criteria</h2>
            <ul className="space-y-2.5 text-sm text-[#65717D] leading-relaxed">
              {opportunity.eligibilityCriteria.length === 0 && (
                <li>Not stated in the listing excerpt. Check the original listing.</li>
              )}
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
                <strong className="text-[#101820]">Stipend / Salary:</strong> {opportunity.stipendOrCtc || 'Not disclosed'}
              </p>
              {opportunity.durationMonths && (
                <p>
                  <strong className="text-[#101820]">Duration:</strong> {opportunity.durationMonths} month{opportunity.durationMonths === 1 ? '' : 's'}
                </p>
              )}
              {opportunity.openings && (
                <p>
                  <strong className="text-[#101820]">Openings:</strong> {opportunity.openings}
                </p>
              )}
            </div>
          </section>

          <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-4" aria-labelledby="safe-apply-heading">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
              <h2 id="safe-apply-heading" className="text-base font-semibold text-[#101820]">
                Safe Apply Check
              </h2>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#15803D]">What SAARTHI could confirm</p>
              <ul className="space-y-2 text-xs text-[#4B5865] leading-relaxed">
                {safety.facts.map((fact) => (
                  <li key={fact.label} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong className="text-[#101820]">{fact.label}:</strong> {fact.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#B45309]">Warnings</p>
              {safety.warnings.length === 0 ? (
                <p className="text-xs text-[#65717D]">No warning signs were detected in the listing text.</p>
              ) : (
                <ul className="space-y-2">
                  {safety.warnings.map((warning) => (
                    <li
                      key={warning.label}
                      className={`text-xs rounded-lg border px-3 py-2 leading-relaxed ${
                        warning.severity === 'high'
                          ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                          : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                      }`}
                    >
                      <strong>{warning.label}.</strong> {warning.detail}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="pt-3 border-t border-[#E6EDF4] text-xs text-[#65717D] space-y-1.5">
              <p>
                These checks are indicators only and cannot guarantee that a listing is genuine or safe. Never pay a fee
                or share OTPs, bank or Aadhaar details to get a job.
              </p>
              <p>
                Report job fraud:{' '}
                {CYBERCRIME_RESOURCES.map((r, i) => (
                  <React.Fragment key={r.url}>
                    {i > 0 && ' · '}
                    <a
                      href={r.url}
                      target={r.url.startsWith('http') ? '_blank' : undefined}
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0788F9] hover:text-[#0572D4]"
                    >
                      {r.label}
                    </a>
                  </React.Fragment>
                ))}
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
