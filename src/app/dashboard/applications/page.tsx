'use client';

import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { ApplicationsPage } from '../../../views/ApplicationsPage';

export default function DashboardApplicationsPage() {
  const router = useRouter();
  const { applications, mode } = useSaarthiWorkspace();

  return (
    <ApplicationsPage
      applications={applications}
      onNavigate={(path) => router.push(path)}
      subtitle={
        mode === 'account'
          ? 'Track each application you started across opportunity selection, resume eligibility matching, skill assessment, and verification reporting.'
          : undefined
      }
    />
  );
}
