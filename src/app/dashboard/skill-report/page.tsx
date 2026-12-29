'use client';

import { useRouter } from 'next/navigation';
import { PlanPanel } from '../../../components/PlanPanel';
import { CareerPlanSection } from '../../../components/premium/CareerPlanSection';
import { LockedPremiumCard } from '../../../components/premium/PremiumLock';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { SkillReportPage } from '../../../views/SkillReportPage';

export default function DashboardSkillReportPage() {
  const router = useRouter();
  const { skillReport, mode, plan, account } = useSaarthiWorkspace();
  const isAccount = mode === 'account';

  return (
    <SkillReportPage
      skillReport={skillReport}
      eligibility={account?.eligibility}
      onNavigate={(path) => router.push(path)}
      headerPanel={mode === 'account' ? <PlanPanel /> : undefined}
      summaryLabel={mode === 'account' ? 'Assessment Summary (Your Saved Attempts)' : undefined}
      detailedLocked={isAccount && plan !== 'premium' ? <LockedPremiumCard feature="detailed-report" /> : undefined}
      extraSection={isAccount ? <CareerPlanSection onNavigate={(path) => router.push(path)} /> : undefined}
    />
  );
}
