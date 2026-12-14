'use client';

import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { ApplicationsPage } from '../../../views/ApplicationsPage';

export default function DashboardApplicationsPage() {
  const router = useRouter();
  const { applications } = useSaarthiWorkspace();

  return (
    <ApplicationsPage
      applications={applications}
      onNavigate={(path) => router.push(path)}
    />
  );
}
