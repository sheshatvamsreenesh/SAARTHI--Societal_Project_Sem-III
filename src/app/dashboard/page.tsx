'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../context/SaarthiWorkspaceContext';
import { SAMPLE_OPPORTUNITIES } from '../../data/demoData';
import { opportunityPath } from '../../lib/opportunities/catalog';
import { accountActivity } from '../../lib/workspace/derive';
import { PlanPanel } from '../../components/PlanPanel';
import { PremiumFeaturesCard } from '../../components/premium/PremiumFeaturesCard';
import { DashboardOverview, type DashboardAccountSummary } from '../../views/DashboardOverview';

export default function DashboardPage() {
  const router = useRouter();
  const {
    studentProfile,
    profileCompletion,
    applications,
    assessments,
    skillReport,
    resumeFile,
    account,
    planAccess,
  } = useSaarthiWorkspace();

  const accountSummary = useMemo<DashboardAccountSummary | undefined>(() => {
    if (!account) return undefined;
    const submitted = account.attempts.some((a) => a.status === 'submitted');
    return {
      firstName: (studentProfile.fullName || '').split(/\s+/)[0],
      planLabel:
        planAccess.source === 'premium' ? 'Premium (demo)' : planAccess.source === 'trial' ? 'Premium trial' : 'Free',
      stepsDone: [
        account.applications.length > 0 || account.saved.length > 0,
        account.eligibility.length > 0,
        submitted,
        skillReport.some((s) => s.demonstrationLevel === 'Demonstrated'),
      ],
      activity: accountActivity(account),
      savedOpportunities: account.saved.map((s) => s.opportunity).filter(Boolean),
      onSelectOpportunity: (opp) => router.push(opportunityPath(opp, '/dashboard/opportunities')),
      loadError: account.loadError,
    };
  }, [account, planAccess.source, router, skillReport, studentProfile.fullName]);

  return (
    <DashboardOverview
      studentProfile={studentProfile}
      profileCompletion={profileCompletion}
      opportunities={SAMPLE_OPPORTUNITIES}
      applications={applications}
      assessments={assessments}
      skillReport={skillReport}
      resumeFile={resumeFile}
      onNavigate={(path) => router.push(path)}
      account={accountSummary}
      planSection={
        account ? (
          <div className="space-y-4">
            <PlanPanel />
            <PremiumFeaturesCard onNavigate={(path) => router.push(path)} />
          </div>
        ) : undefined
      }
    />
  );
}
