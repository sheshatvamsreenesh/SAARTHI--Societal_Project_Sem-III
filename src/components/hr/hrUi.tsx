import React from 'react';
import { OVERALL_LABELS } from '../../lib/eligibility/engine';
import { StatusBadge, type StatusTone } from '../ui/StatusBadge';

export const RECRUITMENT_TONES: Record<string, StatusTone> = {
  Applied: 'neutral',
  'Under Review': 'blue',
  Shortlisted: 'blue',
  'Interview Scheduled': 'amber',
  Rejected: 'red',
  Selected: 'green',
};

export const ELIGIBILITY_LABELS: Record<string, { label: string; tone: StatusTone }> = {
  eligible: { label: OVERALL_LABELS.eligible, tone: 'green' },
  partially_eligible: { label: OVERALL_LABELS.partially_eligible, tone: 'amber' },
  needs_clarification: { label: OVERALL_LABELS.needs_clarification, tone: 'amber' },
  not_eligible: { label: OVERALL_LABELS.not_eligible, tone: 'red' },
};

export const OPPORTUNITY_TONES: Record<string, StatusTone> = { draft: 'neutral', published: 'green', closed: 'red', expired: 'amber' };

/** "under_review" → "Under Review" */
export function statusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function EligibilityBadge({ overall }: { overall: string | null | undefined }) {
  const entry = overall ? ELIGIBILITY_LABELS[overall] : undefined;
  return entry ? <StatusBadge label={entry.label} tone={entry.tone} /> : <StatusBadge label="Not checked yet" tone="neutral" showIcon={false} />;
}

export function formatDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', withTime
    ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }
    : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[#101820] tracking-tight">{title}</h1>
        {description && <p className="text-sm text-[#65717D] max-w-2xl">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`bg-white border border-[#E6EDF4] rounded-xl p-5 sm:p-6 ${className}`}>{children}</section>;
}

export function ErrorNotice({ message }: { message: string }) {
  return (
    <div role="alert" className="bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm rounded-xl p-4">
      {message}
    </div>
  );
}
