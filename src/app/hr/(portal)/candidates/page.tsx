import { CandidateTable } from '../../../../components/hr/CandidateTable';
import { ErrorNotice, PageHeader } from '../../../../components/hr/hrUi';
import { loadCandidates, loadCompanyOpportunities } from '../../../../lib/hr/data';
import { requireApprovedHr } from '../../../../lib/hr/session';

export const dynamic = 'force-dynamic';

export default async function HrCandidatesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const state = await requireApprovedHr();
  const query = await searchParams;
  const [candidates, opps] = await Promise.all([loadCandidates(state.supabase), loadCompanyOpportunities(state.supabase)]);
  const initialOpportunity = typeof query.opportunity === 'string' ? query.opportunity : '';
  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidates"
        description="Students who applied to your company’s opportunities. You only see applicants for your own roles; other students and other companies’ applicants are never shown."
      />
      {candidates.error && <ErrorNotice message={candidates.error} />}
      <CandidateTable
        rows={candidates.rows}
        opportunities={opps.rows.map((o) => ({ id: o.id, title: o.title }))}
        initialOpportunity={initialOpportunity}
      />
    </div>
  );
}
