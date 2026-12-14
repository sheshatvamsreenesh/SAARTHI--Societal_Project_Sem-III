'use client';

import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  SAMPLE_APPLICATIONS,
  SAMPLE_ASSESSMENTS,
  SAMPLE_LEARNING_RESOURCES,
  SAMPLE_SKILL_REPORT,
  SAMPLE_STUDENT_PROFILE,
} from '../data/demoData';
import {
  AssessmentModule,
  LearningResource,
  ResumeFileDetails,
  SkillVerificationEntry,
  StudentApplication,
  StudentProfile,
} from '../types/saarthi';

interface SaarthiWorkspaceContextValue {
  studentProfile: StudentProfile;
  setStudentProfile: React.Dispatch<React.SetStateAction<StudentProfile>>;
  profileCompletion: number;
  resumeFile: ResumeFileDetails | null;
  setResumeFile: React.Dispatch<React.SetStateAction<ResumeFileDetails | null>>;
  applications: StudentApplication[];
  assessments: AssessmentModule[];
  completeAssessment: (moduleId: string, answers: Record<string, number>) => void;
  skillReport: SkillVerificationEntry[];
  resources: LearningResource[];
  updateResourceStatus: (id: string, status: LearningResource['status']) => void;
}

const SaarthiWorkspaceContext = createContext<SaarthiWorkspaceContextValue | null>(null);

export const SaarthiWorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(SAMPLE_STUDENT_PROFILE);
  const [resumeFile, setResumeFile] = useState<ResumeFileDetails | null>({
    fileName: 'Aarav_Kulkarni_Resume_Sample.pdf',
    fileSizeLabel: '248 KB',
    fileType: 'PDF Document',
    uploadedAt: 'Sample resume preloaded',
    isSample: true,
  });
  const [applications] = useState<StudentApplication[]>(SAMPLE_APPLICATIONS);
  const [assessments, setAssessments] = useState<AssessmentModule[]>(SAMPLE_ASSESSMENTS);
  const [skillReport, setSkillReport] = useState<SkillVerificationEntry[]>(SAMPLE_SKILL_REPORT);
  const [resources, setResources] = useState<LearningResource[]>(SAMPLE_LEARNING_RESOURCES);

  const profileCompletion = useMemo(() => {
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
  }, [studentProfile, resumeFile]);

  const completeAssessment = (moduleId: string, answers: Record<string, number>) => {
    const targetMod = assessments.find((m) => m.id === moduleId);
    setAssessments((prev) =>
      prev.map((m) =>
        m.id === moduleId
          ? { ...m, status: 'Completed', scheduledLabel: 'Completed in Demo Workspace' }
          : m
      )
    );

    if (!targetMod) return;

    setSkillReport((prev) => {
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
    setResources((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  };

  return (
    <SaarthiWorkspaceContext.Provider
      value={{
        studentProfile,
        setStudentProfile,
        profileCompletion,
        resumeFile,
        setResumeFile,
        applications,
        assessments,
        completeAssessment,
        skillReport,
        resources,
        updateResourceStatus,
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
