'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Briefcase, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { deleteDraftOpportunity, saveOpportunity, setOpportunityStatus, type OpportunityInput } from '../../app/hr/actions';
import { OPPORTUNITY_CATEGORIES } from '../../data/demoData';
import { isPastDeadline, todayInIndia } from '../../lib/dates';
import { composeExperience, composePay, displayStatus, isNumericAmount, OPPORTUNITY_STATUS_LABELS, splitExperience, splitPay, type OpportunityDisplayStatus } from '../../lib/hr/compose';
import { EMPLOYMENT_TYPES, PAY_PERIODS, WORK_MODES, type CompanyOpportunityRow, type OpportunityStatus, type PublicCompanyOpportunity } from '../../lib/hr/types';
import { Button } from '../ui/Buttons';
import { FormInput } from '../ui/FormInput';
import { ConfirmDialog } from '../ui/States';
import { StatusBadge } from '../ui/StatusBadge';
import { OPPORTUNITY_TONES, formatDate } from './hrUi';
import { OpportunityPreview } from './OpportunityPreview';
import { SkillPicker } from './SkillPicker';

type EditorInput = OpportunityInput & { mandatorySkills: string[]; preferredSkills: string[] };

const BLANK: EditorInput = {
  title: '', description: '', category: 'Software Development', mandatorySkills: [], preferredSkills: [], experience: '',
  minExperienceYears: '', maxExperienceYears: '', qualification: '', location: '', workMode: 'On-Site', employmentType: 'Internship',
  payAmount: '', payPeriod: 'per month', openings: '', durationMonths: '', applicationDeadline: '', status: 'draft',
};

const asText = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(Number(n)));
const asNumber = (s: string) => (s.trim() === '' ? null : Number(s));

function toInput(row: CompanyOpportunityRow): EditorInput {
  // Older postings have only the combined text; it is split where possible and otherwise kept as written.
  const pay = row.pay_amount ? { amount: row.pay_amount, period: row.pay_period } : splitPay(row.stipend_or_ctc);
  const years =
    row.min_experience_years != null || row.max_experience_years != null
      ? { min: row.min_experience_years, max: row.max_experience_years }
      : splitExperience(row.experience);
  return {
    id: row.id, title: row.title, description: row.description, category: row.category,
    mandatorySkills: row.mandatory_skills, preferredSkills: row.preferred_skills,
    experience: row.experience, minExperienceYears: asText(years.min), maxExperienceYears: asText(years.max), qualification: row.qualification, location: row.location, workMode: row.work_mode,
    employmentType: row.employment_type, payAmount: pay.amount, payPeriod: pay.period,
    openings: asText(row.openings), durationMonths: asText(row.duration_months), applicationDeadline: row.application_deadline ?? '', status: row.status,
  };
}

/** The student-facing listing for the values in the form. */
function toPosting(v: EditorInput, companyName: string, isDemo: boolean): PublicCompanyOpportunity {
  return {
    id: v.id ?? 'co-preview', title: v.title.trim(), description: v.description, category: v.category, mandatorySkills: v.mandatorySkills,
    preferredSkills: v.preferredSkills,
    experience: composeExperience(asNumber(v.minExperienceYears), asNumber(v.maxExperienceYears)) || v.experience,
    qualification: v.qualification, location: v.location, workMode: v.workMode, employmentType: v.employmentType,
    stipendOrCtc: composePay(v.payAmount, v.payPeriod), applicationDeadline: v.applicationDeadline || null, publishedAt: null,
    companyName, companyWebsite: '', companyIndustry: '', isDemo, openings: asNumber(v.openings),
    durationMonths: v.employmentType === 'Internship' ? asNumber(v.durationMonths) : null,
  };
}

const selectClass = 'w-full bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3.5 py-2.5 text-sm text-[#101820] focus:outline-none';

export const OpportunityManager: React.FC<{
  opportunities: CompanyOpportunityRow[];
  applicationCounts: Record<string, number>;
  companyName: string;
  isDemo?: boolean;
}> = ({ opportunities, applicationCounts, companyName, isDemo = false }) => {
  const router = useRouter();
  const params = useSearchParams();
  const [editing, setEditing] = useState<EditorInput | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'close' | 'delete'; row: CompanyOpportunityRow } | null>(null);
  const [filter, setFilter] = useState<'all' | OpportunityDisplayStatus>('all');

  useEffect(() => {
    if (params.get('new') === '1') setEditing({ ...BLANK });
  }, [params]);

  const set = (key: keyof OpportunityInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setEditing((v) => (v ? { ...v, [key]: e.target.value } : v));
    if (errors[key]) setErrors((p) => ({ ...p, [key]: '' }));
  };

  const setSkills = (key: 'mandatorySkills' | 'preferredSkills') => (skills: string[]) => {
    setEditing((v) => (v ? { ...v, [key]: skills } : v));
    if (errors[key]) setErrors((p) => ({ ...p, [key]: '' }));
  };

  const validate = (editing: EditorInput, status: OpportunityStatus): Record<string, string> => {
    const next: Record<string, string> = {};
    if (editing.title.trim().length < 3) next.title = 'Enter a job title (at least 3 characters).';
    if (status === 'published') {
      if (editing.description.trim().length < 30) next.description = 'Add a description of at least 30 characters before publishing.';
      if (!editing.mandatorySkills.length) next.mandatorySkills = 'Add at least one required skill before publishing.';
      if (isPastDeadline(editing.applicationDeadline)) next.applicationDeadline = 'The deadline has passed. Choose today or a later date.';
    }
    const min = asNumber(editing.minExperienceYears);
    const max = asNumber(editing.maxExperienceYears);
    if (min !== null && !(min >= 0 && min <= 50)) next.minExperienceYears = 'Enter 0 to 50 years.';
    if (max !== null && !(max >= 0 && max <= 50)) next.maxExperienceYears = 'Enter 0 to 50 years.';
    else if (min !== null && max !== null && max < min) next.maxExperienceYears = 'Cannot be less than the minimum.';
    const openings = asNumber(editing.openings);
    if (openings !== null && !(Number.isInteger(openings) && openings >= 1 && openings <= 10000)) next.openings = 'Enter a whole number of at least 1.';
    const months = asNumber(editing.durationMonths);
    if (editing.employmentType === 'Internship' && months !== null && !(Number.isInteger(months) && months >= 1 && months <= 36)) next.durationMonths = 'Enter 1 to 36 months.';
    if (isNumericAmount(editing.payAmount) && !editing.payPeriod) next.payPeriod = 'Select a payment period.';
    return next;
  };

  /** Publishing always goes through the preview. */
  const openPreview = (input: EditorInput) => {
    const next = validate(input, 'published');
    setErrors(next);
    setNotice(null);
    setEditing(input);
    setPreviewing(Object.keys(next).length === 0);
  };

  const closeEditor = () => {
    setEditing(null);
    setPreviewing(false);
    setErrors({});
    router.replace('/hr/opportunities/');
  };

  const save = async (status: OpportunityStatus) => {
    if (!editing) return;
    const next = validate(editing, status);
    setErrors(next);
    if (Object.keys(next).length) {
      setPreviewing(false);
      return;
    }
    setBusy('save');
    const result = await saveOpportunity({ ...editing, status });
    setBusy(null);
    if (!result.ok) {
      setNotice({ ok: false, text: result.error });
      setPreviewing(false);
      return;
    }
    setNotice({ ok: true, text: status === 'published' ? 'Opportunity published. Students can now find it in Find Opportunities.' : status === 'closed' ? 'Opportunity saved as closed.' : 'Draft saved.' });
    closeEditor();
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

  const visible = opportunities.filter((o) => filter === 'all' || displayStatus(o) === filter);

  return (
    <div className="space-y-5">
      {notice && (
        <p role="status" className={`text-sm rounded-lg p-3 border ${notice.ok ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'}`}>{notice.text}</p>
      )}

      {editing && previewing ? (
        <OpportunityPreview
          posting={toPosting(editing, companyName, isDemo)}
          publishing={busy === 'save'}
          alreadyPublished={editing.status === 'published'}
          onBack={() => setPreviewing(false)}
          onPublish={() => void save('published')}
        />
      ) : editing ? (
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
            <SkillPicker label="Required Skills (mandatory)" helperText="Checked by SAARTHI’s automated eligibility. Pick a suggestion or add your own."
              value={editing.mandatorySkills} onChange={setSkills('mandatorySkills')} error={errors.mandatorySkills} />
            <SkillPicker label="Preferred Skills" helperText="Good to have. Never makes a student ineligible."
              value={editing.preferredSkills} onChange={setSkills('preferredSkills')} />
            <FormInput label="Qualification" placeholder="e.g. B.Tech / B.E. in Computer Science" value={editing.qualification} onChange={set('qualification')} maxLength={300} />
            <div className="space-y-1">
              <div className="grid grid-cols-2 gap-3">
                <FormInput label="Min Experience (years)" type="number" min={0} max={50} step={0.5} placeholder="0" value={editing.minExperienceYears} onChange={set('minExperienceYears')} error={errors.minExperienceYears} />
                <FormInput label="Max Experience (years)" type="number" min={0} max={50} step={0.5} placeholder="2" value={editing.maxExperienceYears} onChange={set('maxExperienceYears')} error={errors.maxExperienceYears} />
              </div>
              <p className="text-xs text-[#65717D]">
                {editing.experience && !editing.minExperienceYears && !editing.maxExperienceYears
                  ? `Currently shown as “${editing.experience}”. Fill these in to replace it.`
                  : `Shown as: ${composeExperience(asNumber(editing.minExperienceYears), asNumber(editing.maxExperienceYears)) || 'not stated'}. Use 0 and 0 for freshers only.`}
              </p>
            </div>
            <FormInput label="Location" placeholder="e.g. Pune" value={editing.location} onChange={set('location')} maxLength={160} />
            <div className="space-y-1">
              <div className="grid grid-cols-2 gap-3">
                <FormInput label="Stipend / CTC Amount (₹)" placeholder="e.g. 20,000" value={editing.payAmount} onChange={set('payAmount')} maxLength={80} />
                <div className="space-y-1.5">
                  <label htmlFor="opp-pay-period" className="block text-sm font-medium text-[#101820]">Payment Period</label>
                  <select id="opp-pay-period" className={selectClass} value={editing.payPeriod} onChange={set('payPeriod')} aria-invalid={Boolean(errors.payPeriod)}>
                    <option value="">Select</option>
                    {PAY_PERIODS.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
                  </select>
                  {errors.payPeriod && <p className="text-xs text-[#DC2626]">{errors.payPeriod}</p>}
                </div>
              </div>
              <p className="text-xs text-[#65717D]">Shown as: {composePay(editing.payAmount, editing.payPeriod) || 'Not disclosed'}</p>
            </div>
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
            <FormInput label="Number of Openings" type="number" min={1} max={10000} step={1} placeholder="e.g. 5" value={editing.openings} onChange={set('openings')} error={errors.openings} />
            {editing.employmentType === 'Internship' && (
              <FormInput label="Internship Duration (months)" type="number" min={1} max={36} step={1} placeholder="e.g. 6" value={editing.durationMonths} onChange={set('durationMonths')} error={errors.durationMonths} />
            )}
            <FormInput label="Application Deadline" type="date" min={todayInIndia()} helperText="Applications close at the end of this day (India time)." value={editing.applicationDeadline} onChange={set('applicationDeadline')} error={errors.applicationDeadline} />
          </div>
          <div className="flex flex-wrap gap-3 pt-2 border-t border-[#E6EDF4]">
            <Button onClick={() => openPreview(editing)} disabled={busy === 'save'}>Preview &amp; {editing.status === 'published' ? 'Save' : 'Publish'}</Button>
            {editing.status !== 'published' && <Button variant="secondary" onClick={() => save('draft')} loading={busy === 'save'}>Save Draft</Button>}
            <Button variant="ghost" onClick={closeEditor}>Cancel</Button>
          </div>
        </section>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-1 p-1 bg-white border border-[#E6EDF4] rounded-lg w-fit" role="tablist" aria-label="Filter by status">
            {(['all', 'published', 'expired', 'draft', 'closed'] as const).map((f) => (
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
                <StatusBadge label={OPPORTUNITY_STATUS_LABELS[displayStatus(o)]} tone={OPPORTUNITY_TONES[displayStatus(o)]} showIcon={false} />
              </div>
              <p className="text-xs text-[#65717D]">
                Required: {o.mandatory_skills.join(', ') || '—'}{o.preferred_skills.length ? ` · Preferred: ${o.preferred_skills.join(', ')}` : ''}
              </p>
              <p className="text-xs text-[#65717D]">
                {o.status === 'published' && o.published_at ? `Published ${formatDate(o.published_at)}` : `Updated ${formatDate(o.updated_at)}`}
                {o.application_deadline ? ` · Deadline ${formatDate(o.application_deadline)}` : ''}
                {o.openings ? ` · ${o.openings} opening${o.openings === 1 ? '' : 's'}` : ''}
              </p>
              {displayStatus(o) === 'expired' && (
                <p className="text-xs text-[#92400E]">The deadline has passed: students no longer see this role and cannot apply. Edit the deadline to reopen it.</p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6EDF4]">
                <Link href={`/hr/candidates/?opportunity=${o.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0788F9] mr-auto">
                  <Users className="w-3.5 h-3.5" /> {applicationCounts[o.id] ?? 0} application{(applicationCounts[o.id] ?? 0) === 1 ? '' : 's'}
                </Link>
                <Button size="sm" variant="outline" onClick={() => { setNotice(null); setEditing(toInput(o)); }}><Pencil className="w-3.5 h-3.5" /> Edit</Button>
                {o.status !== 'published' && <Button size="sm" variant="secondary" loading={busy === o.id} onClick={() => openPreview(toInput(o))}>Publish</Button>}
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
