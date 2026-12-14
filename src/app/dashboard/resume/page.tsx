import { ResumePageClient } from '../../../components/pages/ResumePageClient';
import { resolveOpportunity } from '../../../lib/opportunities/resolve';
import { getAccountSession } from '../../../lib/workspace/session';

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function DashboardResumePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const oppId = first(query.opp);
  const session = oppId ? await getAccountSession() : null;
  const opportunity = oppId
    ? await resolveOpportunity(oppId, { q: first(query.q), l: first(query.l) }, session?.supabase ?? null)
    : undefined;
  return <ResumePageClient initialOpportunityId={oppId ?? undefined} initialOpportunity={opportunity ?? null} />;
}
