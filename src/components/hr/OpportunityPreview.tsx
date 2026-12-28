'use client';

import React from 'react';
import { companyOpportunityToOpportunity } from '../../lib/hr/opportunity';
import type { PublicCompanyOpportunity } from '../../lib/hr/types';
import { Button } from '../ui/Buttons';
import { FormattedText } from '../ui/FormattedText';
import { StatusBadge } from '../ui/StatusBadge';

/** What students will see, shown before anything is published. */
export const OpportunityPreview: React.FC<{
  posting: PublicCompanyOpportunity;
  publishing: boolean;
  alreadyPublished: boolean;
  onBack: () => void;
  onPublish: () => void;
}> = ({ posting, publishing, alreadyPublished, onBack, onPublish }) => {
  const o = companyOpportunityToOpportunity(posting);
  const facts: [string, string][] = [
    ['Stipend / Salary', o.stipendOrCtc],
    ['Location', o.location],
    ['Work Mode', o.workMode],
    ['Type', o.type],
    ['Experience', posting.experience || 'Not stated'],
    ['Openings', o.openings ? String(o.openings) : 'Not stated'],
    ...(o.durationMonths ? [['Duration', `${o.durationMonths} month${o.durationMonths === 1 ? '' : 's'}`] as [string, string]] : []),
    ['Deadline', o.deadlineLabel],
  ];
  return (
    <section className="bg-white border border-[#E6EDF4] rounded-xl p-5 sm:p-6 space-y-6" aria-label="Preview" data-testid="opportunity-preview">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label="Preview" tone="blue" showIcon={false} />
          {o.isDemo && <StatusBadge label="Demo" tone="amber" showIcon={false} />}
          <span className="text-xs text-[#65717D]">{alreadyPublished ? 'Your changes are not saved yet.' : 'Not published yet. Check the details as students will see them.'}</span>
        </div>
        <h2 className="text-xl font-bold text-[#101820]">{o.title}</h2>
        <p className="text-sm text-[#65717D]">{o.company} · {o.category}</p>
      </div>
      <dl className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-[#65717D]">{label}</dt>
            <dd className="text-sm font-medium text-[#101820] break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-[#101820]">Description</h3>
        <FormattedText text={posting.description} />
      </div>
      {([['Required skills (mandatory)', o.mandatorySkills], ['Preferred skills', o.preferredSkills]] as const).map(([label, skills]) => (
        <div key={label} className="space-y-2">
          <h3 className="text-sm font-semibold text-[#101820]">{label}</h3>
          {skills.length ? (
            <div className="flex flex-wrap gap-2">
              {skills.map((s) => <span key={s} className="px-2.5 py-1 text-xs font-medium text-[#101820] bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg">{s}</span>)}
            </div>
          ) : <p className="text-sm text-[#65717D]">None</p>}
        </div>
      ))}
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-[#101820]">Qualification</h3>
        <p className="text-sm text-[#65717D]">{posting.qualification || 'Not stated'}</p>
      </div>
      <div className="flex flex-wrap gap-3 pt-4 border-t border-[#E6EDF4]">
        <Button onClick={onPublish} loading={publishing}>{alreadyPublished ? 'Save & Keep Published' : 'Publish Now'}</Button>
        <Button variant="outline" onClick={onBack} disabled={publishing}>Back to Editing</Button>
      </div>
    </section>
  );
};
