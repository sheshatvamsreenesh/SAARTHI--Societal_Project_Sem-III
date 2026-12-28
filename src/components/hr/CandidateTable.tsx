'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Users } from 'lucide-react';
import { formatDuration, isUnusuallyShort } from '../../lib/assessment/policy';
import { RECRUITMENT_STATUSES, type CandidateRow } from '../../lib/hr/types';
import { StatusBadge } from '../ui/StatusBadge';
import { EligibilityBadge, ELIGIBILITY_LABELS, RECRUITMENT_TONES, formatDate } from './hrUi';

const selectClass = 'bg-white border border-[#E6EDF4] focus:border-[#0788F9] rounded-lg px-3 py-2 text-sm text-[#101820] focus:outline-none';

function assessmentLabel(r: CandidateRow): string {
  if (r.assessmentTotal != null && r.assessmentScore != null) {
    return `${r.assessmentScore}/${r.assessmentTotal} (${Math.round(Number(r.assessmentPercentage ?? 0))}%)`;
  }
  return r.assessmentStatus === 'Completed' ? 'Completed' : 'Not taken';
}

export const CandidateTable: React.FC<{
  rows: CandidateRow[];
  opportunities: { id: string; title: string }[];
  initialOpportunity: string;
}> = ({ rows, opportunities, initialOpportunity }) => {
  const [q, setQ] = useState('');
  const [opportunity, setOpportunity] = useState(opportunities.some((o) => o.id === initialOpportunity) ? initialOpportunity : 'all');
  const [status, setStatus] = useState('all');
  const [eligibility, setEligibility] = useState('all');

  // Rows arrive in the default order from the server (eligibility, then assessment score, then newest).
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (opportunity !== 'all' && r.opportunityId !== opportunity) return false;
      if (status !== 'all' && r.recruitmentStatus !== status) return false;
      if (eligibility !== 'all' && (r.eligibilityOverall ?? 'none') !== eligibility) return false;
      if (term && !`${r.candidateName} ${r.candidateEmail ?? ''} ${r.institution ?? ''} ${r.opportunityTitle}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [rows, q, opportunity, status, eligibility]);

  if (rows.length === 0) {
    return (
      <div className="bg-white border border-[#E6EDF4] rounded-xl px-6 py-12 text-center">
        <Users className="w-8 h-8 mx-auto mb-3 text-[#0788F9]" aria-hidden="true" />
        <p className="text-sm font-semibold text-[#101820]">No applicants yet</p>
        <p className="text-sm text-[#65717D] mt-1">When students apply to your published opportunities, they appear here with their SAARTHI eligibility and assessment results.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E6EDF4] rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <label className="md:col-span-4 relative flex items-center">
          <span className="sr-only">Search candidates</span>
          <Search className="w-4 h-4 text-[#65717D] absolute left-3 pointer-events-none" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email, college or role" className={`${selectClass} w-full pl-9`} />
        </label>
        <select aria-label="Filter by opportunity" className={`${selectClass} md:col-span-3`} value={opportunity} onChange={(e) => setOpportunity(e.target.value)}>
          <option value="all">All opportunities</option>
          {opportunities.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
        </select>
        <select aria-label="Filter by recruitment status" className={`${selectClass} md:col-span-2`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>
          {RECRUITMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Filter by eligibility" className={`${selectClass} md:col-span-3`} value={eligibility} onChange={(e) => setEligibility(e.target.value)}>
          <option value="all">All eligibility results</option>
          {Object.entries(ELIGIBILITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          <option value="none">Not checked yet</option>
        </select>
      </div>
      <p className="text-xs text-[#65717D]">
        Showing {filtered.length} of {rows.length}. Default order: SAARTHI eligibility result, then completed assessment score, then newest application. No AI ranking is applied.
      </p>

      <div className="bg-white border border-[#E6EDF4] rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]">
          <thead className="bg-[#F8FAFC] text-left text-xs text-[#65717D]">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Candidate</th>
              <th scope="col" className="px-4 py-3 font-medium">Applied role</th>
              <th scope="col" className="px-4 py-3 font-medium">Applied</th>
              <th scope="col" className="px-4 py-3 font-medium">Eligibility (automated)</th>
              <th scope="col" className="px-4 py-3 font-medium">Assessment</th>
              <th scope="col" className="px-4 py-3 font-medium">Recruitment status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6EDF4]">
            {filtered.map((r) => (
              <tr key={r.applicationId} className="hover:bg-[#F8FBFF]">
                <td className="px-4 py-3">
                  <Link href={`/hr/candidates/${r.applicationId}/`} className="font-semibold text-[#101820] hover:text-[#0788F9]">{r.candidateName}</Link>
                  {r.candidateEmail && <span className="block text-xs text-[#65717D] break-all">{r.candidateEmail}</span>}
                  {r.institution && (
                    <span className="block text-xs text-[#65717D]">{r.institution}</span>
                  )}
                </td>
                <td className="px-4 py-3 text-[#65717D]">{r.opportunityTitle}</td>
                <td className="px-4 py-3 text-[#65717D] whitespace-nowrap">{formatDate(r.appliedAt)}</td>
                <td className="px-4 py-3"><EligibilityBadge overall={r.eligibilityOverall} /></td>
                <td className="px-4 py-3 text-[#101820] tabular-nums whitespace-nowrap">
                  {assessmentLabel(r)}
                  {r.assessmentSubmittedAt && (
                    <span className="block text-xs text-[#65717D]">
                      {formatDuration(r.assessmentDurationSeconds)} · Attempt {r.assessmentAttemptNumber ?? 1} · {formatDate(r.assessmentSubmittedAt)}
                    </span>
                  )}
                  {isUnusuallyShort(r.assessmentDurationSeconds, r.assessmentTotal) && <span className="block text-xs text-[#92400E]">Short completion time</span>}
                </td>
                <td className="px-4 py-3"><StatusBadge label={r.recruitmentStatus} tone={RECRUITMENT_TONES[r.recruitmentStatus]} showIcon={false} />
                  {r.recruitmentStatus === 'Interview Scheduled' && r.interviewAt && <span className="block text-xs text-[#65717D] mt-1">{formatDate(r.interviewAt, true)}</span>}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[#65717D]">No candidates match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
