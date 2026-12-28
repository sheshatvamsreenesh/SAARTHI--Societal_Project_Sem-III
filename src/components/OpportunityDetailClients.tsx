'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PublicShell } from './PublicShell';
import { SubmitApplicationDialog } from './SubmitApplicationDialog';
import { useSaarthiWorkspace } from '../context/SaarthiWorkspaceContext';
import { withOpportunityContext } from '../lib/opportunities/catalog';
import { assessmentAccess } from '../lib/workspace/derive';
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
  const { savedOpportunityIds, toggleSavedOpportunity, account, applications, refreshAccount } = useSaarthiWorkspace();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const application = opportunity ? applications.find((a) => a.opportunityId === opportunity.id) : undefined;
  const submitted = justSubmitted || Boolean(application?.submittedAt);

  return (
    <>
      <OpportunityDetailsPage
        opportunity={opportunity}
        onBack={() => router.push('/dashboard/opportunities')}
        // Opening the resume check never creates or submits an application.
        onContinueToResume={() => opportunity && router.push(resumePath(opportunity))}
        onStartAssessment={(modId) => opportunity && router.push(assessmentPath(modId, opportunity))}
        onApply={account ? () => setApplying(true) : undefined}
        submittedLabel={submitted ? (opportunity?.source === 'jooble' ? 'Marked as Applied' : 'Application Submitted') : null}
        assessment={account && opportunity ? assessmentAccess(account, opportunity.id) : null}
        isSaved={opportunity ? savedOpportunityIds.has(opportunity.id) : false}
        saveError={saveError}
        onToggleSave={async () => {
          if (!opportunity) return;
          setSaveError(await toggleSavedOpportunity(opportunity));
        }}
        insideDashboard
      />
      {applying && opportunity && (
        <SubmitApplicationDialog
          opportunity={opportunity}
          onClose={() => setApplying(false)}
          onCheckResume={() => router.push(resumePath(opportunity))}
          onSubmitted={() => {
            setApplying(false);
            setJustSubmitted(true);
            refreshAccount();
          }}
        />
      )}
    </>
  );
};
