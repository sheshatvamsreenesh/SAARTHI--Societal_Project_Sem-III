'use client';

import React, { useEffect, useState } from 'react';
import { previewApplication, submitApplication, type ApplicationPreview } from '../app/dashboard/actions';
import { OVERALL_LABELS } from '../lib/eligibility/engine';
import { formatDateTime } from '../lib/workspace/derive';
import type { Opportunity } from '../types/saarthi';
import { Button } from './ui/Buttons';

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-0.5 sm:gap-3 py-2.5 border-b border-[#E6EDF4] last:border-0">
    <dt className="text-xs font-semibold text-[#65717D]">{label}</dt>
    <dd className="text-sm text-[#101820] break-words min-w-0">{children}</dd>
  </div>
);

/**
 * Confirmation screen before an application exists. Opening it only reads data;
 * the application is created when the student presses the final button.
 */
export const SubmitApplicationDialog: React.FC<{
  opportunity: Opportunity;
  onClose: () => void;
  onSubmitted: () => void;
  onCheckResume: () => void;
}> = ({ opportunity, onClose, onSubmitted, onCheckResume }) => {
  const [preview, setPreview] = useState<ApplicationPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = { opportunityId: opportunity.id, q: opportunity.searchKeywords, l: opportunity.searchLocation };
  const { opportunityId, q, l } = ref;

  useEffect(() => {
    let active = true;
    previewApplication({ opportunityId, q, l })
      .then((result) => {
        if (!active) return;
        if (result.ok) setPreview(result.data);
        else setError(result.error);
      })
      .catch(() => active && setError('The details could not be loaded. Please try again.'));
    return () => {
      active = false;
    };
  }, [opportunityId, q, l]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const external = opportunity.source === 'jooble';
  const actionLabel = external ? 'Mark as Applied' : 'Submit Application';

  const submit = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const result = await submitApplication({ ...ref, confirmed: true, resumeId: preview.resume?.id ?? null, overall: preview.eligibility?.overall ?? null });
      if (result.ok) onSubmitted();
      else setError(result.error);
    } catch {
      setError('The application could not be submitted. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#001626]/45 p-4" role="dialog" aria-modal="true" aria-labelledby="submit-application-title">
      <div className="bg-white border border-[#E6EDF4] rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-lg space-y-4">
        <div className="space-y-1">
          <h3 id="submit-application-title" className="text-lg font-semibold text-[#101820]">
            {external ? 'Mark this role as applied?' : 'Review before you submit'}
          </h3>
          <p className="text-sm text-[#65717D]">
            {opportunity.title} · {opportunity.company}
          </p>
        </div>

        {!preview && !error && <p className="text-sm text-[#65717D]" role="status">Loading what will be shared…</p>}

        {preview && external && !preview.blocker && (
          <p className="text-sm text-[#65717D] leading-relaxed">
            SAARTHI does not send anything for external listings. Apply on the original site first; this only records in My Applications that you did.
          </p>
        )}

        {preview && !external && !preview.blocker && (
          <>
            <p className="text-sm text-[#65717D] leading-relaxed">
              {preview.kind === 'sample'
                ? 'This is a demo listing, so no employer receives anything. Your application is recorded in SAARTHI with:'
                : preview.isDemo
                ? `${preview.company} is a demo company used to show how SAARTHI works. Its demo recruiter will be able to see:`
                : `${preview.company} will be able to see:`}
            </p>
            <dl className="border border-[#E6EDF4] rounded-lg px-4">
              <Row label="Contact details">
                {preview.contact.fullName || 'Name not added'} · {preview.contact.email}
                {preview.contact.phone ? ` · ${preview.contact.phone}` : ''}
                <span className="block text-xs text-[#65717D]">Plus the city, education details and profile links in your SAARTHI profile.</span>
              </Row>
              <Row label="Resume information">
                {preview.resume ? preview.resume.fileName : 'No resume'}
                {preview.resume && (
                  <span className="block text-xs text-[#65717D]">
                    Uploaded {formatDateTime(preview.resume.uploadedAt)}. The details SAARTHI read from it are shared: education, skills, projects, experience, certifications and links. The PDF file itself is not.
                  </span>
                )}
              </Row>
              <Row label="Eligibility result">
                {preview.eligibility ? (
                  <>
                    <strong>{OVERALL_LABELS[preview.eligibility.overall]}</strong> · {preview.eligibility.metCount} met, {preview.eligibility.missingCount} missing, {preview.eligibility.unclearCount} unclear
                    <span className="block text-xs text-[#65717D]">Including the evidence quoted for each requirement and any clarifications you added.</span>
                  </>
                ) : (
                  'Not checked'
                )}
              </Row>
              <Row label="Assessment result">
                {preview.assessment ? (
                  <>
                    {preview.assessment.score}/{preview.assessment.total} ({Math.round(preview.assessment.percentage)}%) · {formatDateTime(preview.assessment.submittedAt)}
                    <span className="block text-xs text-[#65717D]">With the time taken, attempt number and results per skill.</span>
                  </>
                ) : (
                  <>
                    Not taken for this role
                    <span className="block text-xs text-[#65717D]">If you take it later, your first result for this role is added to the application.</span>
                  </>
                )}
              </Row>
            </dl>
            <p className="text-xs text-[#65717D]">This record is kept as submitted: a resume you upload later does not change it. An application cannot be edited after it is submitted.</p>
          </>
        )}

        {preview?.blocker && (
          <p className="text-sm text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3">{preview.blocker.message}</p>
        )}
        {error && (
          <p role="alert" className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">{error}</p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>Cancel</Button>
          {preview?.blocker?.code === 'RESUME_REQUIRED' || preview?.blocker?.code === 'ELIGIBILITY_REQUIRED' ? (
            <Button size="sm" onClick={onCheckResume}>Check Resume Eligibility</Button>
          ) : (
            <Button size="sm" loading={busy} disabled={!preview || Boolean(preview.blocker)} onClick={() => void submit()}>{actionLabel}</Button>
          )}
        </div>
      </div>
    </div>
  );
};
