'use client';

import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../context/SaarthiWorkspaceContext';
import { SAMPLE_OPPORTUNITIES } from '../../data/demoData';
import { DashboardOverview } from '../../views/DashboardOverview';

export default function DashboardPage() {
  const router = useRouter();
  const {
    studentProfile,
    profileCompletion,
    applications,
    assessments,
    skillReport,
    resumeFile,
  } = useSaarthiWorkspace();

  return (
    <DashboardOverview
      studentProfile={studentProfile}
      profileCompletion={profileCompletion}
      opportunities={SAMPLE_OPPORTUNITIES}
      applications={applications}
      assessments={assessments}
      skillReport={skillReport}
      resumeFile={resumeFile}
      onNavigate={(path) => router.push(path)}
    />
  );
}
