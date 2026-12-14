'use client';

import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { LearningResourcesPage } from '../../../views/LearningResourcesPage';

export default function DashboardResourcesPage() {
  const { resources, updateResourceStatus } = useSaarthiWorkspace();

  return (
    <LearningResourcesPage
      resources={resources}
      onUpdateStatus={updateResourceStatus}
    />
  );
}
