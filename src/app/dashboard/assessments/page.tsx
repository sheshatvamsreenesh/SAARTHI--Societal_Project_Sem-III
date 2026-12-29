'use client';

import { Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getAttemptReview, startAssessmentAttempt, submitAssessmentAttempt } from '../actions';
import { usePremiumGate } from '../../../components/premium/PremiumGate';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { ELIGIBILITY_THRESHOLD_PERCENT, isCurrentEligibility, requiredSkillMatch } from '../../../lib/eligibility/engine';
import { AssessmentPage, type AssessmentGate, type LiveAssessmentEngine } from '../../../views/AssessmentPage';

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

  // Shown before starting. The server repeats this check and has the final word.
  const gate = useMemo<AssessmentGate | undefined>(() => {
    if (!account || !opportunityId) return undefined;
    const checkPath = `/dashboard/resume?opp=${encodeURIComponent(opportunityId)}`;
    const check = account.eligibility.find((e) => e.opportunityId === opportunityId && e.resumeId === account.resumes[0]?.id);
    if (!check || !isCurrentEligibility(check.requirements)) {
      return { blocked: true, title: 'Check your eligibility first', message: 'This assessment opens after your resume has been checked against this role.', missing: [], checkPath };
    }
    const match = requiredSkillMatch(check.requirements);
    const role = `${check.opportunity.title} · ${check.opportunity.company}`;
    if (match.eligible) return { blocked: false, title: 'Eligible', message: `${role}: ${match.matched.length} of ${match.total} required skills matched (${match.percent}%).`, missing: [], checkPath };
    return {
      blocked: true,
      title: 'Not Eligible',
      message:
        match.percent === null
          ? `${role}: this listing does not state its required skills, so eligibility cannot be calculated.`
          : `${role}: ${match.matched.length} of ${match.total} required skills matched (${match.percent}%). At least ${ELIGIBILITY_THRESHOLD_PERCENT}% is needed to take this assessment.`,
      missing: match.missing,
      checkPath,
    };
  }, [account, opportunityId]);

  return (
    <AssessmentPage
      gate={gate}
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
