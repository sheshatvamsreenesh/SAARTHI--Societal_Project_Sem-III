'use client';

import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { ProfilePage } from '../../../views/ProfilePage';

export default function DashboardProfilePage() {
  const router = useRouter();
  const { studentProfile, setStudentProfile, profileCompletion, resumeFile } =
    useSaarthiWorkspace();

  return (
    <ProfilePage
      profile={studentProfile}
      profileCompletion={profileCompletion}
      resumeFile={resumeFile}
      onSaveProfile={setStudentProfile}
      onNavigate={(path) => router.push(path)}
    />
  );
}
