'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PublicShell } from '../../components/PublicShell';
import { CardSkeleton } from '../../components/ui/States';
import { opportunityPath } from '../../lib/opportunities/catalog';
import { OpportunityListingPage } from '../../views/OpportunityListingPage';

function OpportunitiesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <OpportunityListingPage
      initialQuery={searchParams.get('q') || ''}
      initialCategory={searchParams.get('category') || ''}
      onSelectOpportunity={(_id, opp) => router.push(opportunityPath(opp, '/opportunities'))}
    />
  );
}

export default function OpportunitiesPage() {
  return (
    <PublicShell>
      <Suspense
        fallback={
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-10">
            <CardSkeleton count={4} />
          </div>
        }
      >
        <OpportunitiesContent />
      </Suspense>
    </PublicShell>
  );
}
