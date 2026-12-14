'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { PublicShell } from './PublicShell';
import { SAMPLE_OPPORTUNITIES } from '../data/demoData';
import { OpportunityDetailsPage } from '../views/OpportunityDetailsPage';

export const PublicOpportunityDetailClient: React.FC<{ id: string }> = ({ id }) => {
  const router = useRouter();
  const selectedOpp = SAMPLE_OPPORTUNITIES.find((o) => o.id === id);

  return (
    <PublicShell>
      <OpportunityDetailsPage
        opportunity={selectedOpp}
        onBack={() => router.push('/opportunities')}
        onContinueToResume={(oppId) => router.push(`/dashboard/resume?opp=${oppId}`)}
        onStartAssessment={(modId) => router.push(`/dashboard/assessments?module=${modId}`)}
      />
    </PublicShell>
  );
};

export const DashboardOpportunityDetailClient: React.FC<{ id: string }> = ({ id }) => {
  const router = useRouter();
  const selectedOpp = SAMPLE_OPPORTUNITIES.find((o) => o.id === id);

  return (
    <OpportunityDetailsPage
      opportunity={selectedOpp}
      onBack={() => router.push('/dashboard/opportunities')}
      onContinueToResume={(oppId) => router.push(`/dashboard/resume?opp=${oppId}`)}
      onStartAssessment={(modId) => router.push(`/dashboard/assessments?module=${modId}`)}
      insideDashboard
    />
  );
};
