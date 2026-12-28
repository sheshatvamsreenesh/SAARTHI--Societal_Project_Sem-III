'use client';

import { Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getAttemptReview, recordAssessmentEvent, startAssessmentAttempt, submitAssessmentAttempt } from '../actions';
import { SAMPLE_OPPORTUNITIES } from '../../../data/demoData';
import { usePremiumGate } from '../../../components/premium/PremiumGate';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { assessmentAccess, latestChecks } from '../../../lib/workspace/derive';
import { AssessmentPage, type AssessmentRoleContext, type LiveAssessmentEngine } from '../../../views/AssessmentPage';

function AssessmentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { assessments, completeAssessment, account, plan, refreshAccount } = useSaarthiWorkspace();
  const { openUpgrade } = usePremiumGate();
  const opportunityId = searchParams.get('opp');
  const roleModuleId = searchParams.get('module');

  // The role the assessment is taken for; the server repeats the eligibility check before starting.
  const role = useMemo<AssessmentRoleContext | null>(() => {
    if (!account || !opportunityId || !roleModuleId) return null;
    const check = latestChecks(account).find((c) => c.opportunityId === opportunityId);
    const known =
      check?.opportunity ??
      account.saved.find((s) => s.opportunityId === opportunityId)?.opportunity ??
      SAMPLE_OPPORTUNITIES.find((o) => o.id === opportunityId);
    const mandatory = (check?.requirements ?? []).filter((r) => r.category === 'skill' && r.level === 'mandatory');
    const tags = new Set(mandatory.flatMap((r) => r.assessmentTags ?? []));
    const perAttempt = account.modules.find((m) => m.id === roleModuleId)?.questionsPerAttempt ?? 5;
    return {
      moduleId: roleModuleId,
      opportunityId,
      title: known?.title ?? 'the selected role',
      company: known?.company ?? 'the employer',
      access: assessmentAccess(account, opportunityId),
      questionCount: Math.max(perAttempt, Math.min(24, tags.size * 3)),
      uncovered: mandatory.filter((r) => r.assessmentTags?.length === 0).map((r) => r.requirement),
    };
  }, [account, opportunityId, roleModuleId]);

  // Signed-in students take server-scored attempts; the demo workspace keeps local scoring.
  const liveEngine = useMemo<LiveAssessmentEngine | undefined>(() => {
    if (!account) return undefined;
    return {
      start: async (moduleId) => {
        const result = await startAssessmentAttempt({ moduleId, opportunityId: moduleId === roleModuleId ? opportunityId : null });
        if (!result.ok && result.code === 'PREMIUM_REQUIRED') openUpgrade('unlimited-attempts');
        return result;
      },
      submit: async (attemptId, answers) => {
        const result = await submitAssessmentAttempt({ attemptId, answers });
        if (result.ok) refreshAccount();
        return result;
      },
      recordEvent: (attemptId, type) => recordAssessmentEvent(attemptId, type),
      loadReview: (attemptId) => getAttemptReview(attemptId),
      history: account.attempts,
      plan,
      onUpgrade: () => openUpgrade('unlimited-attempts'),
    };
  }, [account, opportunityId, roleModuleId, plan, refreshAccount, openUpgrade]);

  return (
    <AssessmentPage
      assessments={assessments}
      initialModuleId={searchParams.get('module') || undefined}
      onCompleteAssessment={completeAssessment}
      onNavigate={(path) => router.push(path)}
      liveEngine={liveEngine}
      role={role}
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
