'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '../ui/Buttons';
import { FormInput } from '../ui/FormInput';
import { submitCompanyForReview, updateCompanyProfile } from '../../app/hr/actions';

/** Industry / location / description: submitted for review (before approval) or saved (approved companies). */
export const CompanyDetailsForm: React.FC<{
  mode: 'submit' | 'update';
  initial: { industry: string; description: string; location: string };
}> = ({ mode, initial }) => {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (values.industry.trim().length < 2) next.industry = 'Please enter your industry.';
    if (values.location.trim().length < 2) next.location = 'Please enter your company location.';
    if (values.description.trim().length < 20) next.description = 'Please describe your company in at least 20 characters.';
    setErrors(next);
    setNotice(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    const result = mode === 'submit' ? await submitCompanyForReview(values) : await updateCompanyProfile(values);
    setSaving(false);
    setNotice(result.ok ? { ok: true, text: result.message ?? 'Saved.' } : { ok: false, text: result.error });
    if (result.ok) router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormInput label="Industry" placeholder="e.g. Software, Banking, Manufacturing" value={values.industry} maxLength={120}
          onChange={(e) => setValues((v) => ({ ...v, industry: e.target.value }))} error={errors.industry} />
        <FormInput label="Location" placeholder="e.g. Pune, Maharashtra" value={values.location} maxLength={160}
          onChange={(e) => setValues((v) => ({ ...v, location: e.target.value }))} error={errors.location} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="company-description" className="block text-sm font-medium text-[#101820]">Company Description</label>
        <textarea id="company-description" rows={5} maxLength={2000} value={values.description}
          onChange={(e) => setValues((v) => ({ ...v, description: e.target.value }))}
          aria-invalid={Boolean(errors.description)}
          className={`w-full bg-white border ${errors.description ? 'border-[#DC2626]' : 'border-[#E6EDF4] focus:border-[#0788F9]'} rounded-lg px-3.5 py-2.5 text-sm text-[#101820] focus:outline-none focus:ring-3 focus:ring-[#0788F9]/15`} />
        {errors.description && <p className="text-xs text-[#DC2626]">{errors.description}</p>}
      </div>
      {notice && (
        <p role="status" className={`text-sm rounded-lg p-3 border ${notice.ok ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'}`}>
          {notice.text}
        </p>
      )}
      <Button type="submit" loading={saving}>{mode === 'submit' ? 'Submit for SAARTHI Review' : 'Save Company Profile'}</Button>
    </form>
  );
};
