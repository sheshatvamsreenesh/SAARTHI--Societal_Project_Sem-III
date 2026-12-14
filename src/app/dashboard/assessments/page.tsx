'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { AssessmentPage } from '../../../views/AssessmentPage';

function AssessmentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { assessments, completeAssessment } = useSaarthiWorkspace();

  return (
    <AssessmentPage
      assessments={assessments}
      initialModuleId={searchParams.get('module') || undefined}
      onCompleteAssessment={completeAssessment}
      onNavigate={(path) => router.push(path)}
    />
  );
}

export default function DashboardAssessmentsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#65717D]">Loading assessments...</div>}>
      <AssessmentContent />
    </Suspense>
  );
}
