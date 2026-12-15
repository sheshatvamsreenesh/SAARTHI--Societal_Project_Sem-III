'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  SAMPLE_APPLICATIONS,
  SAMPLE_ASSESSMENTS,
  SAMPLE_LEARNING_RESOURCES,
  SAMPLE_SKILL_REPORT,
  SAMPLE_STUDENT_PROFILE,
} from '../data/demoData';
import { FREE_ACCESS, type PlanAccess } from '../lib/plans/access';
import { saveProfile as saveProfileAction, setLearningStatus, setOpportunitySaved } from '../app/dashboard/actions';
import {
  accountAssessments,
  accountProfileCompletion,
  accountResources,
  accountSkillReport,
  resumeFileDetails,
} from '../lib/workspace/derive';
import {
  AccountWorkspaceSnapshot,
  AssessmentModule,
  LearningResource,
  Opportunity,
  ResumeFileDetails,
  ResumeRecord,
  SkillVerificationEntry,
  StudentApplication,
  StudentProfile,
  SubscriptionPlan,
} from '../types/saarthi';

/** A PDF analysed without an account (kept in memory only, never stored). Unused since the demo workspace was removed. */
export interface DemoResumeUpload {
  resume: ResumeRecord;
  text: string;
}

interface SaarthiWorkspaceContextValue {
  mode: 'demo' | 'account';
  plan: SubscriptionPlan;
  /** Effective plan with trial details (signed-in students only). */
  planAccess: PlanAccess;
  account: AccountWorkspaceSnapshot | null;
  studentProfile: StudentProfile;
  setStudentProfile: React.Dispatch<React.SetStateAction<StudentProfile>>;
  saveProfile: (profile: StudentProfile) => Promise<string | null>;
  profileCompletion: number;
  resumeFile: ResumeFileDetails | null;
  setResumeFile: React.Dispatch<React.SetStateAction<ResumeFileDetails | null>>;
  demoUpload: DemoResumeUpload | null;
  setDemoUpload: React.Dispatch<React.SetStateAction<DemoResumeUpload | null>>;
  applications: StudentApplication[];
  assessments: AssessmentModule[];
  completeAssessment: (moduleId: string, answers: Record<string, number>) => void;
  skillReport: SkillVerificationEntry[];
  resources: LearningResource[];
  updateResourceStatus: (id: string, status: LearningResource['status']) => void;
  savedOpportunityIds: Set<string>;
  toggleSavedOpportunity: (opportunity: Opportunity) => Promise<string | null>;
  refreshAccount: () => void;
  isRefreshing: boolean;
}

const SaarthiWorkspaceContext = createContext<SaarthiWorkspaceContextValue | null>(null);

export const SaarthiWorkspaceProvider: React.FC<{
  children: React.ReactNode;
  /** Signed-in student's data, loaded on the server. Omitted on public pages (sample listings only). */
  account?: AccountWorkspaceSnapshot | null;
}> = ({ children, account = null }) => {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const refreshAccount = useCallback(() => startTransition(() => router.refresh()), [router]);

  const [studentProfile, setStudentProfile] = useState<StudentProfile>(account?.profile ?? SAMPLE_STUDENT_PROFILE);
  const [resumeFile, setResumeFile] = useState<ResumeFileDetails | null>(
    account
      ? resumeFileDetails(account.resumes[0])
      : {
          fileName: 'Aarav_Kulkarni_Resume_Sample.pdf',
          fileSizeLabel: '248 KB',
          fileType: 'PDF Document',
          uploadedAt: 'Sample resume preloaded',
          isSample: true,
        }
  );
  const [demoUpload, setDemoUpload] = useState<DemoResumeUpload | null>(null);
  const [demoApplications] = useState<StudentApplication[]>(SAMPLE_APPLICATIONS);
  const [demoAssessments, setDemoAssessments] = useState<AssessmentModule[]>(SAMPLE_ASSESSMENTS);
  const [demoSkillReport, setDemoSkillReport] = useState<SkillVerificationEntry[]>(SAMPLE_SKILL_REPORT);
  const [demoResources, setDemoResources] = useState<LearningResource[]>(SAMPLE_LEARNING_RESOURCES);
  const [demoSaved, setDemoSaved] = useState<Set<string>>(() => new Set());
  const [accountResourceOverrides, setAccountResourceOverrides] = useState<Record<string, LearningResource['status']>>({});
  const [accountSavedOverrides, setAccountSavedOverrides] = useState<Record<string, boolean>>({});

  // Keep local state in step with fresh server data after router.refresh().
  useEffect(() => {
    if (!account) return;
    setStudentProfile(account.profile);
    setResumeFile(resumeFileDetails(account.resumes[0]));
    setAccountResourceOverrides({});
    setAccountSavedOverrides({});
  }, [account]);

  const profileCompletion = useMemo(() => {
    if (account) return accountProfileCompletion({ ...account, profile: studentProfile });
    const checks = [
      Boolean(studentProfile.fullName.trim()),
      Boolean(studentProfile.email.trim()),
      Boolean(studentProfile.phone.trim()),
      Boolean(studentProfile.city.trim()),
      Boolean(studentProfile.degree.trim()),
      Boolean(studentProfile.institution.trim()),
      studentProfile.skills.length >= 3,
      Boolean(resumeFile),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [account, studentProfile, resumeFile]);

  const saveProfile = useCallback(
    async (profile: StudentProfile) => {
      setStudentProfile(profile);
      if (!account) return null;
      const result = await saveProfileAction(profile);
      if (!result.ok) {
        setStudentProfile(account.profile);
        return result.error;
      }
      refreshAccount();
      return null;
    },
    [account, refreshAccount]
  );

  const completeAssessment = (moduleId: string, answers: Record<string, number>) => {
    const targetMod = demoAssessments.find((m) => m.id === moduleId);
    setDemoAssessments((prev) =>
      prev.map((m) =>
        m.id === moduleId
          ? { ...m, status: 'Completed', scheduledLabel: 'Completed in Demo Workspace' }
          : m
      )
    );

    if (!targetMod) return;

    setDemoSkillReport((prev) => {
      const updated = [...prev];
      targetMod.questions.forEach((q) => {
        const chosen = answers[q.id];
        const isCorrect = chosen === q.correctIndex;
        const existingIdx = updated.findIndex(
          (entry) => entry.skill.toLowerCase() === q.skillTag.toLowerCase()
        );
        const nextLevel =
          chosen === undefined
            ? 'Not Assessed'
            : isCorrect
            ? 'Demonstrated'
            : 'Needs Improvement';

        const nextEntry: SkillVerificationEntry = {
          skill: q.skillTag,
          claimedInResume: existingIdx >= 0 ? updated[existingIdx].claimedInResume : false,
          demonstrationLevel: nextLevel,
          observedAccuracyLabel:
            chosen === undefined
              ? 'Skipped during assessment'
              : isCorrect
              ? 'Verified in completed demo module'
              : 'Review recommended after module check',
          assessmentModule: targetMod.title,
          notes:
            chosen === undefined
              ? 'Complete this question to evaluate readiness.'
              : isCorrect
              ? 'Accurate response recorded in demonstration assessment.'
              : 'Revisit core concepts and targeted learning resources.',
        };

        if (existingIdx >= 0) {
          updated[existingIdx] = nextEntry;
        } else {
          updated.push(nextEntry);
        }
      });
      return updated;
    });
  };

  const updateResourceStatus = (id: string, status: LearningResource['status']) => {
    if (!account) {
      setDemoResources((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      return;
    }
    setAccountResourceOverrides((prev) => ({ ...prev, [id]: status }));
    void setLearningStatus(id, status).then((result) => {
      if (result.ok) refreshAccount();
      else setAccountResourceOverrides((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    });
  };

  const savedOpportunityIds = useMemo(() => {
    if (!account) return demoSaved;
    const ids = new Set(account.saved.map((s) => s.opportunityId));
    for (const [id, saved] of Object.entries(accountSavedOverrides)) {
      if (saved) ids.add(id);
      else ids.delete(id);
    }
    return ids;
  }, [account, demoSaved, accountSavedOverrides]);

  const toggleSavedOpportunity = useCallback(
    async (opportunity: Opportunity) => {
      const nextSaved = !savedOpportunityIds.has(opportunity.id);
      if (!account) {
        setDemoSaved((prev) => {
          const next = new Set(prev);
          if (nextSaved) next.add(opportunity.id);
          else next.delete(opportunity.id);
          return next;
        });
        return null;
      }
      setAccountSavedOverrides((prev) => ({ ...prev, [opportunity.id]: nextSaved }));
      const result = await setOpportunitySaved({
        opportunityId: opportunity.id,
        saved: nextSaved,
        q: opportunity.searchKeywords,
        l: opportunity.searchLocation,
      });
      if (!result.ok) {
        setAccountSavedOverrides((prev) => ({ ...prev, [opportunity.id]: !nextSaved }));
        return result.error;
      }
      refreshAccount();
      return null;
    },
    [account, savedOpportunityIds, refreshAccount]
  );

  const accountDerived = useMemo(() => {
    if (!account) return null;
    return {
      assessments: accountAssessments(account),
      skillReport: accountSkillReport(account),
      resources: accountResources(account),
    };
  }, [account]);

  const resources = useMemo(() => {
    if (!accountDerived) return demoResources;
    return accountDerived.resources.map((r) =>
      accountResourceOverrides[r.id] ? { ...r, status: accountResourceOverrides[r.id] } : r
    );
  }, [accountDerived, demoResources, accountResourceOverrides]);

  return (
    <SaarthiWorkspaceContext.Provider
      value={{
        mode: account ? 'account' : 'demo',
        plan: account?.plan ?? 'free',
        planAccess: account?.planAccess ?? FREE_ACCESS,
        account,
        studentProfile,
        setStudentProfile,
        saveProfile,
        profileCompletion,
        resumeFile,
        setResumeFile,
        demoUpload,
        setDemoUpload,
        applications: account ? account.applications : demoApplications,
        assessments: accountDerived ? accountDerived.assessments : demoAssessments,
        completeAssessment,
        skillReport: accountDerived ? accountDerived.skillReport : demoSkillReport,
        resources,
        updateResourceStatus,
        savedOpportunityIds,
        toggleSavedOpportunity,
        refreshAccount,
        isRefreshing,
      }}
    >
      {children}
    </SaarthiWorkspaceContext.Provider>
  );
};

export function useSaarthiWorkspace() {
  const ctx = useContext(SaarthiWorkspaceContext);
  if (!ctx) {
    throw new Error('useSaarthiWorkspace must be used inside SaarthiWorkspaceProvider');
  }
  return ctx;
}

/** Same as useSaarthiWorkspace, but returns null outside a provider (e.g. public pages). */
export function useOptionalSaarthiWorkspace() {
  return useContext(SaarthiWorkspaceContext);
}
