'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../context/SaarthiWorkspaceContext';
import { SAMPLE_OPPORTUNITIES } from '../../data/demoData';
import { opportunityPath } from '../../lib/opportunities/catalog';
import { accountActivity } from '../../lib/workspace/derive';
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
    plan,
  } = useSaarthiWorkspace();

  const accountSummary = useMemo<DashboardAccountSummary | undefined>(() => {
    if (!account) return undefined;
    const submitted = account.attempts.some((a) => a.status === 'submitted');
    return {
      firstName: (studentProfile.fullName || '').split(/\s+/)[0],
      planLabel: plan === 'premium' ? 'Premium (simulated)' : 'Free',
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
  }, [account, plan, router, skillReport, studentProfile.fullName]);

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
    />
  );
}
