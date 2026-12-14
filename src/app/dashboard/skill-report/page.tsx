'use client';

import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { SkillReportPage } from '../../../views/SkillReportPage';

export default function DashboardSkillReportPage() {
  const router = useRouter();
  const { skillReport } = useSaarthiWorkspace();

  return (
    <SkillReportPage
      skillReport={skillReport}
      onNavigate={(path) => router.push(path)}
    />
  );
}
