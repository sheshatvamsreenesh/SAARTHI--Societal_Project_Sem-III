import { PublicOpportunityDetailClient } from '../../../components/OpportunityDetailClients';
import { resolveOpportunity } from '../../../lib/opportunities/resolve';

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function PublicOpportunityDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  // Sample listings come from the catalogue; Jooble listings from the cached server-side search.
  const opportunity = await resolveOpportunity(id, { q: first(query.q), l: first(query.l) });
  return <PublicOpportunityDetailClient opportunity={opportunity} />;
}
