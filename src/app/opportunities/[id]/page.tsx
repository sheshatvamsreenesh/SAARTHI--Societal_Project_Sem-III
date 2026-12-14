import { PublicOpportunityDetailClient } from '../../../components/OpportunityDetailClients';
import { SAMPLE_OPPORTUNITIES } from '../../../data/demoData';

export function generateStaticParams() {
  return SAMPLE_OPPORTUNITIES.map((opp) => ({ id: opp.id }));
}

export default async function PublicOpportunityDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublicOpportunityDetailClient id={id} />;
}
