'use client';

import { Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getAttemptReview, startAssessmentAttempt, submitAssessmentAttempt } from '../actions';
import { usePremiumGate } from '../../../components/premium/PremiumGate';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { AssessmentPage, type LiveAssessmentEngine } from '../../../views/AssessmentPage';

function AssessmentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { assessments, completeAssessment, account, plan, refreshAccount } = useSaarthiWorkspace();
  const { openUpgrade } = usePremiumGate();
  const opportunityId = searchParams.get('opp');

  // Signed-in students take server-scored attempts; the demo workspace keeps local scoring.
  const liveEngine = useMemo<LiveAssessmentEngine | undefined>(() => {
    if (!account) return undefined;
    return {
      start: async (moduleId) => {
        const result = await startAssessmentAttempt({ moduleId, opportunityId });
        if (!result.ok && result.code === 'PREMIUM_REQUIRED') openUpgrade('unlimited-attempts');
        return result;
      },
      submit: async (attemptId, answers) => {
        const result = await submitAssessmentAttempt({ attemptId, answers });
        if (result.ok) refreshAccount();
        return result;
      },
      loadReview: (attemptId) => getAttemptReview(attemptId),
      history: account.attempts,
      plan,
      onUpgrade: () => openUpgrade('unlimited-attempts'),
    };
  }, [account, opportunityId, plan, refreshAccount, openUpgrade]);

  return (
    <AssessmentPage
      assessments={assessments}
      initialModuleId={searchParams.get('module') || undefined}
      onCompleteAssessment={completeAssessment}
      onNavigate={(path) => router.push(path)}
      liveEngine={liveEngine}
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
