'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { setApplicationReview } from '../../app/hr/actions';
import { RECRUITMENT_STATUSES, type CandidateDetail, type RecruitmentStatus } from '../../lib/hr/types';
import { Button } from '../ui/Buttons';
import { FormInput } from '../ui/FormInput';
import { ConfirmDialog } from '../ui/States';
import { formatDate } from './hrUi';

/** ISO time → "YYYY-MM-DDTHH:mm" in India time, for the date and time fields. */
function indiaLocal(iso: string | null | undefined): string {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(time) ? '' : new Date(time + 5.5 * 3600 * 1000).toISOString().slice(0, 16);
}

/** Recruitment status + internal notes. Never touches the automated eligibility result. */
export const ReviewPanel: React.FC<{
  applicationId: string;
  initial: CandidateDetail['review'];
}> = ({ applicationId, initial }) => {
  const router = useRouter();
  const [status, setStatus] = useState<RecruitmentStatus>(initial.status);
  const [notes, setNotes] = useState(initial.notes);
  const [date, setDate] = useState(indiaLocal(initial.interviewAt).slice(0, 10));
  const [time, setTime] = useState(indiaLocal(initial.interviewAt).slice(11));
  const [link, setLink] = useState(initial.interviewLink ?? '');
  const [venue, setVenue] = useState(initial.interviewVenue ?? '');
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const interview = status === 'Interview Scheduled';
  const interviewChanged =
    interview && (`${date}T${time}` !== (indiaLocal(saved.interviewAt) || 'T') || link !== (saved.interviewLink ?? '') || venue !== (saved.interviewVenue ?? ''));
  const dirty = status !== saved.status || notes !== saved.notes || interviewChanged;

  const persist = async () => {
    if (interview && (!date || !time || (!link.trim() && !venue.trim()))) {
      setNotice({ ok: false, text: 'Enter the interview date and time, and a meeting link or venue.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    const result = await setApplicationReview({
      applicationId, status, notes,
      ...(interview ? { interviewAt: `${date}T${time}`, interviewLink: link, interviewVenue: venue } : {}),
    });
    setSaving(false);
    if (!result.ok) {
      setNotice({ ok: false, text: result.error });
      return;
    }
    setSaved(result.data);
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
        <p className="text-[11px] text-[#65717D]">The candidate sees this status in My Applications.</p>
      </div>
      {interview && (
        <fieldset className="space-y-3 border border-[#E6EDF4] rounded-lg p-3" data-testid="interview-fields">
          <legend className="px-1 text-xs font-semibold text-[#101820]">Interview details (shown to the candidate)</legend>
          <FormInput id="interview-date" label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          <FormInput id="interview-time" label="Time (IST)" type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
          <FormInput id="interview-link" label="Meeting link" type="url" maxLength={500} placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
          <FormInput id="interview-venue" label="Venue" maxLength={300} placeholder="Office address and room" value={venue} onChange={(e) => setVenue(e.target.value)} />
          <p className="text-[11px] text-[#65717D]">Add a meeting link, a venue, or both.</p>
        </fieldset>
      )}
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
