import Link from 'next/link';
import { ArrowRight, Briefcase, CalendarClock, CheckCircle2, ClipboardList, Eye, Star, Users } from 'lucide-react';
import { Card, EligibilityBadge, ErrorNotice, PageHeader, RECRUITMENT_TONES, formatDate } from '../../../../components/hr/hrUi';
import { StatusBadge } from '../../../../components/ui/StatusBadge';
import { loadCandidates, loadCompanyOpportunities } from '../../../../lib/hr/data';
import { displayStatus, OPPORTUNITY_STATUS_LABELS } from '../../../../lib/hr/compose';
import { requireApprovedHr } from '../../../../lib/hr/session';
import { RECRUITMENT_STATUSES } from '../../../../lib/hr/types';

export const dynamic = 'force-dynamic';

export default async function HrDashboardPage() {
  const state = await requireApprovedHr();
  const [opps, candidates] = await Promise.all([loadCompanyOpportunities(state.supabase), loadCandidates(state.supabase)]);
  const rows = candidates.rows;
  const count = (status: string) => rows.filter((r) => r.recruitmentStatus === status).length;

  // Every figure below is counted from the database rows loaded above.
  const metrics = [
    { label: 'Published opportunities', value: opps.rows.filter((o) => displayStatus(o) === 'published').length, icon: Briefcase },
    { label: 'Total applications', value: rows.length, icon: ClipboardList },
    { label: 'Under review', value: count('Under Review'), icon: Eye },
    { label: 'Shortlisted', value: count('Shortlisted'), icon: Star },
    { label: 'Interviews scheduled', value: count('Interview Scheduled'), icon: CalendarClock },
    { label: 'Selected', value: count('Selected'), icon: CheckCircle2 },
  ];
  const recent = [...rows].sort((a, b) => b.appliedAt.localeCompare(a.appliedAt)).slice(0, 6);
  const perOpportunity = opps.rows
    .filter((o) => o.status !== 'draft')
    .map((o) => ({ id: o.id, title: o.title, status: displayStatus(o), total: rows.filter((r) => r.opportunityId === o.id).length }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);
  const maxPerOpp = Math.max(1, ...perOpportunity.map((p) => p.total));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${state.status.membership.fullName || 'Recruiter'}`}
        description="Live figures for your company’s opportunities on SAARTHI. Eligibility and assessment results come from SAARTHI’s automated checks; recruitment decisions are yours."
        action={<Link href="/hr/opportunities/?new=1" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0788F9] text-white text-sm font-medium hover:bg-[#0572D4]">Create Opportunity</Link>}
      />
      {(opps.error || candidates.error) && <ErrorNotice message={opps.error ?? candidates.error ?? ''} />}

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-white border border-[#E6EDF4] rounded-xl p-4 space-y-2">
            <Icon className="w-5 h-5 text-[#0788F9]" aria-hidden="true" />
            <p className="text-2xl font-bold text-[#101820] tabular-nums">{value}</p>
            <p className="text-xs text-[#65717D]">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#101820]">Recent applications</h2>
            <Link href="/hr/candidates/" className="text-xs font-semibold text-[#0788F9] inline-flex items-center gap-1">View all <ArrowRight className="w-3.5 h-3.5" /></Link>
          </div>
          {recent.length === 0 ? (
            <div className="text-center py-10 text-sm text-[#65717D]">
              <Users className="w-8 h-8 mx-auto mb-3 text-[#0788F9]" aria-hidden="true" />
              No applications yet. Publish an opportunity and it will appear in the student Find Opportunities page.
            </div>
          ) : (
            <ul className="divide-y divide-[#E6EDF4]">
              {recent.map((r) => (
                <li key={r.applicationId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <Link href={`/hr/candidates/${r.applicationId}/`} className="text-sm font-semibold text-[#101820] hover:text-[#0788F9]">{r.candidateName}</Link>
                    <p className="text-xs text-[#65717D] truncate">{r.candidateEmail || r.institution ? `${r.candidateEmail || r.institution} · ` : ''}{r.opportunityTitle} · {formatDate(r.appliedAt)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <EligibilityBadge overall={r.eligibilityOverall} />
                    <StatusBadge label={r.recruitmentStatus} tone={RECRUITMENT_TONES[r.recruitmentStatus]} showIcon={false} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-4">Recruitment pipeline</h2>
            {rows.length === 0 ? (
              <p className="text-sm text-[#65717D]">The pipeline fills in as students apply.</p>
            ) : (
              <ul className="space-y-3">
                {RECRUITMENT_STATUSES.map((status) => {
                  const n = count(status);
                  return (
                    <li key={status} className="space-y-1">
                      <div className="flex justify-between text-xs"><span className="text-[#101820]">{status}</span><span className="tabular-nums text-[#65717D]">{n}</span></div>
                      <div className="h-2 rounded-full bg-[#EFF8FF]"><div className="h-2 rounded-full bg-[#0788F9]" style={{ width: `${(n / rows.length) * 100}%` }} /></div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-4">Applications by opportunity</h2>
            {perOpportunity.length === 0 ? (
              <p className="text-sm text-[#65717D]">No published opportunities yet.</p>
            ) : (
              <ul className="space-y-3">
                {perOpportunity.map((p) => (
                  <li key={p.id} className="space-y-1">
                    <div className="flex justify-between gap-3 text-xs"><span className="text-[#101820] truncate">{p.title}{p.status === 'published' ? '' : ` (${OPPORTUNITY_STATUS_LABELS[p.status]})`}</span><span className="tabular-nums text-[#65717D]">{p.total}</span></div>
                    <div className="h-2 rounded-full bg-[#EFF8FF]"><div className="h-2 rounded-full bg-[#0788F9]" style={{ width: `${(p.total / maxPerOpp) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
