'use client';

import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../context/SaarthiWorkspaceContext';
import type { Opportunity } from '../../types/saarthi';
import { ResumeWorkflowPage } from '../../views/ResumeWorkflowPage';

export function ResumePageClient({
  initialOpportunityId,
  initialOpportunity,
}: {
  initialOpportunityId?: string;
  initialOpportunity: Opportunity | null;
}) {
  const router = useRouter();
  const { resumeFile, setResumeFile } = useSaarthiWorkspace();

  return (
    <ResumeWorkflowPage
      initialOpportunityId={initialOpportunityId}
      initialOpportunity={initialOpportunity}
      resumeFile={resumeFile}
      onUpdateResumeFile={setResumeFile}
      onNavigate={(path) => router.push(path)}
    />
  );
}
