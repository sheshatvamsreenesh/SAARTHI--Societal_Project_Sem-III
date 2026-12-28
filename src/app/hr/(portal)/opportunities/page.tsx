import { ErrorNotice, PageHeader } from '../../../../components/hr/hrUi';
import { OpportunityManager } from '../../../../components/hr/OpportunityManager';
import { loadCandidates, loadCompanyOpportunities } from '../../../../lib/hr/data';
import { requireApprovedHr } from '../../../../lib/hr/session';

export const dynamic = 'force-dynamic';

export default async function HrOpportunitiesPage() {
  const state = await requireApprovedHr();
  const [opps, candidates] = await Promise.all([loadCompanyOpportunities(state.supabase), loadCandidates(state.supabase)]);
  const { data: company } = await state.supabase.from('companies').select('*').eq('id', state.status.company.id).maybeSingle();
  const isDemo = company?.is_demo === true;
  const counts: Record<string, number> = {};
  for (const c of candidates.rows) counts[c.opportunityId] = (counts[c.opportunityId] ?? 0) + 1;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Opportunities"
        description="Create drafts, publish them to the student Find Opportunities page, and close them when hiring ends. Published roles are labelled as posted on SAARTHI by your company, separate from external Jooble listings."
      />
      {opps.error && <ErrorNotice message={opps.error} />}
      <OpportunityManager opportunities={opps.rows} applicationCounts={counts} companyName={state.status.company.name} isDemo={isDemo} />
    </div>
  );
}
