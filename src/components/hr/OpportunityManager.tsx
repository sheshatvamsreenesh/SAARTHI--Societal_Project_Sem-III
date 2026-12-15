'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Briefcase, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { deleteDraftOpportunity, saveOpportunity, setOpportunityStatus, type OpportunityInput } from '../../app/hr/actions';
import { OPPORTUNITY_CATEGORIES } from '../../data/demoData';
import { EMPLOYMENT_TYPES, WORK_MODES, type CompanyOpportunityRow, type OpportunityStatus } from '../../lib/hr/types';
import { Button } from '../ui/Buttons';
import { FormInput } from '../ui/FormInput';
import { ConfirmDialog } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';
import { OPPORTUNITY_TONES, formatDate } from './hrUi';

const BLANK: OpportunityInput = {
  title: '', description: '', category: 'Software Development', mandatorySkills: '', preferredSkills: '', experience: '',
  qualification: '', location: '', workMode: 'On-Site', employmentType: 'Internship', stipendOrCtc: '', applicationDeadline: '', status: 'draft',
};

function toInput(row: CompanyOpportunityRow): OpportunityInput {
  return {
    id: row.id, title: row.title, description: row.description, category: row.category,
    mandatorySkills: row.mandatory_skills.join(', '), preferredSkills: row.preferred_skills.join(', '),
    experience: row.experience, qualification: row.qualification, location: row.location, workMode: row.work_mode,
    employmentType: row.employment_type, stipendOrCtc: row.stipend_or_ctc, applicationDeadline: row.application_deadline ?? '', status: row.status,
  };
}

const selectClass = 'w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3.5 py-2.5 text-sm text-[#101820] focus:outline-none';

export const OpportunityManager: React.FC<{
  opportunities: CompanyOpportunityRow[];
  applicationCounts: Record<string, number>;
  companyName: string;
}> = ({ opportunities, applicationCounts, companyName }) => {
  const router = useRouter();
  const params = useSearchParams();
  const [editing, setEditing] = useState<OpportunityInput | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'close' | 'delete'; row: CompanyOpportunityRow } | null>(null);
  const [filter, setFilter] = useState<'all' | OpportunityStatus>('all');

  useEffect(() => {
    if (params.get('new') === '1') setEditing({ ...BLANK });
  }, [params]);

  const set = (key: keyof OpportunityInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setEditing((v) => (v ? { ...v, [key]: e.target.value } : v));
    if (errors[key]) setErrors((p) => ({ ...p, [key]: '' }));
  };

  const save = async (status: OpportunityStatus) => {
    if (!editing) return;
    const next: Record<string, string> = {};
    if (editing.title.trim().length < 3) next.title = 'Enter a job title (at least 3 characters).';
    if (status === 'published') {
      if (editing.description.trim().length < 30) next.description = 'Add a description of at least 30 characters before publishing.';
      if (!String(editing.mandatorySkills).split(',').some((s) => s.trim())) next.mandatorySkills = 'Add at least one required skill before publishing.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy('save');
    const result = await saveOpportunity({ ...editing, status });
    setBusy(null);
    if (!result.ok) {
      setNotice({ ok: false, text: result.error });
      return;
    }
    setNotice({ ok: true, text: status === 'published' ? 'Opportunity published. Students can now find it in Find Opportunities.' : status === 'closed' ? 'Opportunity saved as closed.' : 'Draft saved.' });
    setEditing(null);
    router.replace('/hr/opportunities/');
    router.refresh();
  };

  const changeStatus = async (row: CompanyOpportunityRow, status: OpportunityStatus) => {
    setBusy(row.id);
    const result = await setOpportunityStatus({ id: row.id, status });
    setBusy(null);
    setNotice(result.ok ? { ok: true, text: status === 'published' ? `“${row.title}” is published.` : status === 'closed' ? `“${row.title}” is closed to new applications.` : `“${row.title}” moved to drafts.` } : { ok: false, text: result.error });
    if (result.ok) router.refresh();
  };

  const remove = async (row: CompanyOpportunityRow) => {
    setBusy(row.id);
    const result = await deleteDraftOpportunity({ id: row.id });
    setBusy(null);
    setNotice(result.ok ? { ok: true, text: 'Draft deleted.' } : { ok: false, text: result.error });
    if (result.ok) router.refresh();
  };

  const visible = opportunities.filter((o) => filter === 'all' || o.status === filter);

  return (
    <div className="space-y-5">
      {notice && (
        <p role="status" className={`text-sm rounded-lg p-3 border ${notice.ok ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'}`}>{notice.text}</p>
      )}

      {editing ? (
        <section className="bg-white border border-[#E6EDF4] rounded-xl p-5 sm:p-6 space-y-5" aria-label="Opportunity editor">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#101820]">{editing.id ? 'Edit opportunity' : 'New opportunity'}</h2>
            <span className="text-xs text-[#65717D]">Company: {companyName}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput label="Job Title" value={editing.title} onChange={set('title')} error={errors.title} maxLength={160} />
            <div className="space-y-1.5">
              <label htmlFor="opp-category" className="block text-sm font-medium text-[#101820]">Category</label>
              <select id="opp-category" className={selectClass} value={editing.category} onChange={set('category')}>
                {OPPORTUNITY_CATEGORIES.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="opp-description" className="block text-sm font-medium text-[#101820]">Description</label>
            <textarea id="opp-description" rows={6} maxLength={6000} value={editing.description} onChange={set('description')} aria-invalid={Boolean(errors.description)}
              className={`${selectClass} ${errors.description ? 'border-[#DC2626]' : ''}`} placeholder="Role summary, responsibilities and what the candidate will work on." />
            {errors.description && <p className="text-xs text-[#DC2626]">{errors.description}</p>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput label="Required Skills (mandatory)" helperText="Comma-separated. Checked by SAARTHI’s automated eligibility." placeholder="Python, SQL, REST APIs"
              value={String(editing.mandatorySkills)} onChange={set('mandatorySkills')} error={errors.mandatorySkills} />
            <FormInput label="Preferred Skills" helperText="Comma-separated. Good to have." placeholder="Docker, AWS" value={String(editing.preferredSkills)} onChange={set('preferredSkills')} />
            <FormInput label="Qualification" placeholder="e.g. B.Tech / B.E. in Computer Science" value={editing.qualification} onChange={set('qualification')} maxLength={300} />
            <FormInput label="Experience" placeholder="e.g. Freshers or 0–1 years" value={editing.experience} onChange={set('experience')} maxLength={120} />
            <FormInput label="Location" placeholder="e.g. Pune" value={editing.location} onChange={set('location')} maxLength={160} />
            <FormInput label="Stipend / CTC" placeholder="e.g. ₹25,000 per month" value={editing.stipendOrCtc} onChange={set('stipendOrCtc')} maxLength={120} />
            <div className="space-y-1.5">
              <label htmlFor="opp-type" className="block text-sm font-medium text-[#101820]">Employment Type</label>
              <select id="opp-type" className={selectClass} value={editing.employmentType} onChange={set('employmentType')}>
                {EMPLOYMENT_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="opp-mode" className="block text-sm font-medium text-[#101820]">Work Mode</label>
              <select id="opp-mode" className={selectClass} value={editing.workMode} onChange={set('workMode')}>
                {WORK_MODES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <FormInput label="Application Deadline" type="date" value={editing.applicationDeadline} onChange={set('applicationDeadline')} />
          </div>
          <div className="flex flex-wrap gap-3 pt-2 border-t border-[#E6EDF4]">
            <Button onClick={() => save('published')} loading={busy === 'save'}>{editing.status === 'published' ? 'Save & Keep Published' : 'Publish'}</Button>
            {editing.status !== 'published' && <Button variant="secondary" onClick={() => save('draft')} disabled={busy === 'save'}>Save Draft</Button>}
            <Button variant="ghost" onClick={() => { setEditing(null); setErrors({}); router.replace('/hr/opportunities/'); }}>Cancel</Button>
          </div>
        </section>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-1 p-1 bg-white border border-[#E6EDF4] rounded-lg w-fit" role="tablist" aria-label="Filter by status">
            {(['all', 'published', 'draft', 'closed'] as const).map((f) => (
              <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => setFilter(f)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${filter === f ? 'bg-[#EFF8FF] text-[#0788F9]' : 'text-[#65717D] hover:text-[#101820]'}`}>
                {f}
              </button>
            ))}
          </div>
          <Button onClick={() => { setNotice(null); setEditing({ ...BLANK }); }}><Plus className="w-4 h-4" /> Create Opportunity</Button>
        </div>
      )}

      {!editing && (visible.length === 0 ? (
        <div className="bg-white border border-[#E6EDF4] rounded-xl px-6 py-12 text-center">
          <Briefcase className="w-8 h-8 mx-auto mb-3 text-[#0788F9]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#101820]">{opportunities.length ? 'No opportunities with this status' : 'No opportunities yet'}</p>
          <p className="text-sm text-[#65717D] mt-1">Create a draft, then publish it when it is ready for students.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {visible.map((o) => (
            <li key={o.id} className="bg-white border border-[#E6EDF4] rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#101820]">{o.title}</h3>
                  <p className="text-xs text-[#65717D]">{o.employment_type} · {o.location || 'Location not set'} · {o.work_mode}</p>
                </div>
                <StatusBadge label={o.status[0].toUpperCase() + o.status.slice(1)} tone={OPPORTUNITY_TONES[o.status]} showIcon={false} />
              </div>
              <p className="text-xs text-[#65717D]">
                Required: {o.mandatory_skills.join(', ') || '—'}{o.preferred_skills.length ? ` · Preferred: ${o.preferred_skills.join(', ')}` : ''}
              </p>
              <p className="text-xs text-[#65717D]">
                {o.status === 'published' && o.published_at ? `Published ${formatDate(o.published_at)}` : `Updated ${formatDate(o.updated_at)}`}
                {o.application_deadline ? ` · Deadline ${formatDate(o.application_deadline)}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6EDF4]">
                <Link href={`/hr/candidates/?opportunity=${o.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0788F9] mr-auto">
                  <Users className="w-3.5 h-3.5" /> {applicationCounts[o.id] ?? 0} application{(applicationCounts[o.id] ?? 0) === 1 ? '' : 's'}
                </Link>
                <Button size="sm" variant="outline" onClick={() => { setNotice(null); setEditing(toInput(o)); }}><Pencil className="w-3.5 h-3.5" /> Edit</Button>
                {o.status !== 'published' && <Button size="sm" variant="secondary" loading={busy === o.id} onClick={() => changeStatus(o, 'published')}>Publish</Button>}
                {o.status === 'published' && <Button size="sm" variant="outline" disabled={busy === o.id} onClick={() => setConfirm({ kind: 'close', row: o })}>Close</Button>}
                {o.status === 'draft' && <Button size="sm" variant="danger" disabled={busy === o.id} onClick={() => setConfirm({ kind: 'delete', row: o })}><Trash2 className="w-3.5 h-3.5" /> Delete</Button>}
              </div>
            </li>
          ))}
        </ul>
      ))}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.kind === 'delete' ? 'Delete this draft?' : 'Close this opportunity?'}
        description={confirm?.kind === 'delete'
          ? `“${confirm?.row.title}” will be permanently deleted. This cannot be undone.`
          : `“${confirm?.row.title}” will be removed from the student listing and stop accepting applications. Existing applicants stay visible to you.`}
        confirmLabel={confirm?.kind === 'delete' ? 'Delete Draft' : 'Close Opportunity'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const c = confirm;
          setConfirm(null);
          if (c?.kind === 'delete') void remove(c.row);
          else if (c) void changeStatus(c.row, 'closed');
        }}
      />
    </div>
  );
};
