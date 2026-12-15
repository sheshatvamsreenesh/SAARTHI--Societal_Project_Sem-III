'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { setApplicationReview } from '../../app/hr/actions';
import { RECRUITMENT_STATUSES, type RecruitmentStatus } from '../../lib/hr/types';
import { Button } from '../ui/Buttons';
import { ConfirmDialog } from '../ui/States';
import { formatDate } from './hrUi';

/** Recruitment status + internal notes. Never touches the automated eligibility result. */
export const ReviewPanel: React.FC<{
  applicationId: string;
  initial: { status: RecruitmentStatus; notes: string; updatedAt: string | null };
}> = ({ applicationId, initial }) => {
  const router = useRouter();
  const [status, setStatus] = useState<RecruitmentStatus>(initial.status);
  const [notes, setNotes] = useState(initial.notes);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = status !== saved.status || notes !== saved.notes;

  const persist = async () => {
    setSaving(true);
    setNotice(null);
    const result = await setApplicationReview({ applicationId, status, notes });
    setSaving(false);
    if (!result.ok) {
      setNotice({ ok: false, text: result.error });
      return;
    }
    setSaved({ status: result.data.status, notes: result.data.notes, updatedAt: result.data.updatedAt });
    setNotice({ ok: true, text: 'Recruitment status saved. The candidate’s eligibility result is unchanged.' });
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="recruitment-status" className="block text-sm font-medium text-[#101820]">Recruitment status</label>
        <select id="recruitment-status" value={status} onChange={(e) => setStatus(e.target.value as RecruitmentStatus)}
          className="w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3.5 py-2.5 text-sm text-[#101820] focus:outline-none">
          {RECRUITMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="internal-notes" className="block text-sm font-medium text-[#101820]">Internal notes</label>
        <textarea id="internal-notes" rows={5} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="Visible only to approved recruiters of your company. Never shown to the candidate."
          className="w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3.5 py-2.5 text-sm text-[#101820] focus:outline-none" />
        <p className="text-[11px] text-[#65717D]">{notes.length}/4000 · Internal to your company</p>
      </div>
      {notice && (
        <p role="status" className={`text-xs rounded-lg p-3 border ${notice.ok ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'}`}>{notice.text}</p>
      )}
      <Button fullWidth loading={saving} disabled={!dirty}
        onClick={() => (status === 'Rejected' && saved.status !== 'Rejected' ? setConfirmReject(true) : void persist())}>
        Save Recruitment Status
      </Button>
      <p className="text-[11px] text-[#65717D]">Last updated: {formatDate(saved.updatedAt, true)}</p>
      <ConfirmDialog
        open={confirmReject}
        title="Mark this candidate as rejected?"
        description="The recruitment status will be set to Rejected. You can change it later. Their SAARTHI eligibility result is not affected."
        confirmLabel="Mark Rejected"
        onCancel={() => setConfirmReject(false)}
        onConfirm={() => { setConfirmReject(false); void persist(); }}
      />
    </div>
  );
};
