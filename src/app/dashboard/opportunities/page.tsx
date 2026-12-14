'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CardSkeleton } from '../../../components/ui/States';
import { opportunityPath } from '../../../lib/opportunities/catalog';
import { OpportunityListingPage } from '../../../views/OpportunityListingPage';

function DashboardOpportunitiesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <OpportunityListingPage
      initialQuery={searchParams.get('q') || ''}
      initialCategory={searchParams.get('category') || ''}
      onSelectOpportunity={(_id, opp) => router.push(opportunityPath(opp, '/dashboard/opportunities'))}
      insideDashboard
    />
  );
}

export default function DashboardOpportunitiesPage() {
  return (
    <Suspense fallback={<CardSkeleton count={4} />}>
      <DashboardOpportunitiesContent />
    </Suspense>
  );
}
