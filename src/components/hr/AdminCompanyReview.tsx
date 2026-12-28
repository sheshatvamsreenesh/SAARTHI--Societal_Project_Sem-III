'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminReviewCompany, adminReviewRecruiter } from '../../app/hr/actions';
import { Button } from '../ui/Buttons';
import { ConfirmDialog } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';
import { formatDate, statusLabel } from './hrUi';

export interface AdminCompany {
  id: string; name: string; website: string; websiteDomain: string; emailDomain: string; domainMatch: boolean;
  industry: string; description: string; location: string; status: string; reviewNote: string;
  submittedAt: string | null; createdAt: string; isDemo?: boolean; reviewedAt?: string | null;
  recruiters: { userId: string; fullName: string; email: string; designation: string; phone: string; role: string; status: string; createdAt: string }[];
}

const TONE: Record<string, 'green' | 'red' | 'amber' | 'blue' | 'neutral'> = {
  approved: 'green', rejected: 'red', under_review: 'amber', email_verified: 'blue', pending: 'neutral',
};

export const AdminCompanyReview: React.FC<{ companies: AdminCompany[] }> = ({ companies }) => {
  const router = useRouter();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ company: AdminCompany; decision: 'approved' | 'rejected' } | null>(null);
  const [rejecting, setRejecting] = useState<AdminCompany['recruiters'][number] | null>(null);

  const decide = async (company: AdminCompany, decision: 'approved' | 'rejected') => {
    setBusy(company.id);
    const result = await adminReviewCompany({ companyId: company.id, decision, note: notes[company.id] ?? '' });
    setBusy(null);
    setMessage(result.ok ? `${company.name}: ${statusLabel(decision)}.` : result.error);
    if (result.ok) router.refresh();
  };

  const decideRecruiter = async (userId: string, decision: 'approved' | 'rejected') => {
    setBusy(userId);
    const result = await adminReviewRecruiter({ userId, decision });
    setBusy(null);
    setMessage(result.ok ? `Recruiter ${decision}.` : result.error);
    if (result.ok) router.refresh();
  };

  if (!companies.length) return <p className="text-sm text-[#65717D]">No companies have registered yet.</p>;

  return (
    <div className="space-y-4">
      {message && <p role="status" className="text-sm bg-white border border-[#E6EDF4] rounded-lg p-3">{message}</p>}
      {companies.map((c) => (
        <section key={c.id} className="bg-white border border-[#E6EDF4] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#101820]">{c.name}</h2>
              <p className="text-sm text-[#65717D]">{c.website} · {c.industry || 'Industry not set'} · {c.location || 'Location not set'}</p>
              <p className="text-xs text-[#65717D]">Registered {formatDate(c.createdAt)}{c.submittedAt ? ` · submitted ${formatDate(c.submittedAt)}` : ''}{c.reviewedAt ? ` · last reviewed ${formatDate(c.reviewedAt)}` : ''}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {c.isDemo && <StatusBadge label="Demo" tone="amber" showIcon={false} />}
              <StatusBadge label={statusLabel(c.status)} tone={TONE[c.status] ?? 'neutral'} showIcon={false} />
              <StatusBadge label={c.domainMatch ? 'Domains match' : `Domain mismatch: ${c.emailDomain} vs ${c.websiteDomain}`} tone={c.domainMatch ? 'green' : 'amber'} />
            </div>
          </div>
          {c.description && <p className="text-sm text-[#101820]">{c.description}</p>}
          <ul className="divide-y divide-[#E6EDF4] border border-[#E6EDF4] rounded-lg">
            {c.recruiters.map((r) => (
              <li key={r.userId} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-sm">
                  <p className="font-medium text-[#101820]">{r.fullName} <span className="text-xs text-[#65717D]">({statusLabel(r.role)})</span></p>
                  <p className="text-xs text-[#65717D]">{r.designation} · {r.email} · {r.phone}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={statusLabel(r.status)} tone={TONE[r.status] ?? 'amber'} showIcon={false} />
                  {r.status !== 'approved' && <Button size="sm" variant="secondary" disabled={busy === r.userId} onClick={() => decideRecruiter(r.userId, 'approved')}>Approve</Button>}
                  {r.status !== 'rejected' && <Button size="sm" variant="danger" disabled={busy === r.userId} onClick={() => setRejecting(r)}>Reject</Button>}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-col sm:flex-row gap-3">
            <input aria-label={`Review note for ${c.name}`} placeholder="Review note (shown to the company)" value={notes[c.id] ?? c.reviewNote}
              onChange={(e) => setNotes((n) => ({ ...n, [c.id]: e.target.value }))} maxLength={1000}
              className="flex-1 bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2 text-sm focus:outline-none" />
            {c.status !== 'approved' && <Button size="sm" loading={busy === c.id} onClick={() => setConfirm({ company: c, decision: 'approved' })}>Approve company</Button>}
            {c.status !== 'rejected' && <Button size="sm" variant="danger" disabled={busy === c.id} onClick={() => setConfirm({ company: c, decision: 'rejected' })}>Reject company</Button>}
          </div>
        </section>
      ))}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.decision === 'approved' ? `Approve ${confirm?.company.name}?` : `Reject ${confirm?.company.name}?`}
        description={confirm?.decision === 'approved'
          ? 'The company (and the recruiter who registered it) will be able to publish opportunities and see applicants for them. Only approve after verifying the company independently.'
          : 'The company will lose access to publishing and to candidate data, and its published opportunities will be hidden from students.'}
        confirmLabel={confirm?.decision === 'approved' ? 'Approve' : 'Reject'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const c = confirm; setConfirm(null); if (c) void decide(c.company, c.decision); }}
      />
      <ConfirmDialog
        open={Boolean(rejecting)}
        title={`Reject ${rejecting?.fullName || 'this recruiter'}?`}
        description={`${rejecting?.email ?? 'The recruiter'} will lose access to the company’s opportunities and candidate data. The company itself stays as it is, and you can approve the recruiter again later.`}
        confirmLabel="Reject Recruiter"
        onCancel={() => setRejecting(null)}
        onConfirm={() => { const r = rejecting; setRejecting(null); if (r) void decideRecruiter(r.userId, 'rejected'); }}
      />
    </div>
  );
};
