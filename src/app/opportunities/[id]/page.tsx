'use client';

import { useParams, useRouter } from 'next/navigation';
import { PublicShell } from '../../../components/PublicShell';
import { SAMPLE_OPPORTUNITIES } from '../../../data/demoData';
import { OpportunityDetailsPage } from '../../../views/OpportunityDetailsPage';

export default function PublicOpportunityDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const selectedOpp = SAMPLE_OPPORTUNITIES.find((o) => o.id === params?.id);

  return (
    <PublicShell>
      <OpportunityDetailsPage
        opportunity={selectedOpp}
        onBack={() => router.push('/opportunities')}
        onContinueToResume={(id) => router.push(`/dashboard/resume?opp=${id}`)}
        onStartAssessment={(modId) => router.push(`/dashboard/assessments?module=${modId}`)}
      />
    </PublicShell>
  );
}
