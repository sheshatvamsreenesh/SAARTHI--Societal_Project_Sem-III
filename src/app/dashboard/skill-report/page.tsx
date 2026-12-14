'use client';

import { useRouter } from 'next/navigation';
import { PlanPanel } from '../../../components/PlanPanel';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { SkillReportPage } from '../../../views/SkillReportPage';

export default function DashboardSkillReportPage() {
  const router = useRouter();
  const { skillReport, mode } = useSaarthiWorkspace();

  return (
    <SkillReportPage
      skillReport={skillReport}
      onNavigate={(path) => router.push(path)}
      headerPanel={mode === 'account' ? <PlanPanel /> : undefined}
      summaryLabel={mode === 'account' ? 'Assessment Summary (Your Saved Attempts)' : undefined}
    />
  );
}
