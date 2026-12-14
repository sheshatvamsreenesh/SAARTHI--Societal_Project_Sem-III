'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { ResumeWorkflowPage } from '../../../views/ResumeWorkflowPage';

function ResumeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { resumeFile, setResumeFile } = useSaarthiWorkspace();

  return (
    <ResumeWorkflowPage
      initialOpportunityId={searchParams.get('opp') || undefined}
      resumeFile={resumeFile}
      onUpdateResumeFile={setResumeFile}
      onNavigate={(path) => router.push(path)}
    />
  );
}

export default function DashboardResumePage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#65717D]">Loading resume workspace...</div>}>
      <ResumeContent />
    </Suspense>
  );
}
