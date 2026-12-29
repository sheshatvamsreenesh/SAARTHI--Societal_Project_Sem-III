'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PublicShell } from './PublicShell';
import { useSaarthiWorkspace } from '../context/SaarthiWorkspaceContext';
import { withOpportunityContext } from '../lib/opportunities/catalog';
import type { Opportunity } from '../types/saarthi';
import { OpportunityDetailsPage } from '../views/OpportunityDetailsPage';

function resumePath(opportunity: Opportunity) {
  return withOpportunityContext(`/dashboard/resume/?opp=${encodeURIComponent(opportunity.id)}`, opportunity);
}

function assessmentPath(moduleId: string, opportunity: Opportunity) {
  return `/dashboard/assessments/?module=${encodeURIComponent(moduleId)}&opp=${encodeURIComponent(opportunity.id)}`;
}

export const PublicOpportunityDetailClient: React.FC<{ opportunity: Opportunity | undefined }> = ({ opportunity }) => {
  const router = useRouter();

  return (
    <PublicShell>
      <OpportunityDetailsPage
        opportunity={opportunity}
        onBack={() => router.push('/opportunities')}
        onContinueToResume={() => opportunity && router.push(resumePath(opportunity))}
        onStartAssessment={(modId) => opportunity && router.push(assessmentPath(modId, opportunity))}
      />
    </PublicShell>
  );
};

export const DashboardOpportunityDetailClient: React.FC<{ opportunity: Opportunity | undefined }> = ({ opportunity }) => {
  const router = useRouter();
  const { savedOpportunityIds, toggleSavedOpportunity } = useSaarthiWorkspace();
  const [saveError, setSaveError] = useState<string | null>(null);

  return (
    <OpportunityDetailsPage
      opportunity={opportunity}
      onBack={() => router.push('/dashboard/opportunities')}
      // Opens the eligibility check only. The application is created when the student submits it there.
      onContinueToResume={() => opportunity && router.push(resumePath(opportunity))}
      onStartAssessment={(modId) => opportunity && router.push(assessmentPath(modId, opportunity))}
      isSaved={opportunity ? savedOpportunityIds.has(opportunity.id) : false}
      saveError={saveError}
      onToggleSave={async () => {
        if (!opportunity) return;
        setSaveError(await toggleSavedOpportunity(opportunity));
      }}
      insideDashboard
    />
  );
};
