import { DashboardOpportunityDetailClient } from '../../../../components/OpportunityDetailClients';
import { resolveOpportunity } from '../../../../lib/opportunities/resolve';
import { getAccountSession } from '../../../../lib/workspace/session';

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function DashboardOpportunityDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  // Signed-in students can also reopen listings they saved or applied to (their own rows, via RLS).
  const session = await getAccountSession();
  const opportunity = await resolveOpportunity(id, { q: first(query.q), l: first(query.l) }, session?.supabase ?? null);
  return <DashboardOpportunityDetailClient opportunity={opportunity} />;
}
