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
      tracksSubmission={mode === 'account'}
      onNavigate={(path) => router.push(path)}
      subtitle={
        mode === 'account'
          ? 'Your submitted applications, with the resume and result that were sent, the recruitment status and interview details. Unsubmitted ones are marked Not Submitted.'
          : undefined
      }
    />
  );
}
