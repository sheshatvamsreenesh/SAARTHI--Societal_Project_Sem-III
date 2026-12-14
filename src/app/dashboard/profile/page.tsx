'use client';

import { useRouter } from 'next/navigation';
import { useSaarthiWorkspace } from '../../../context/SaarthiWorkspaceContext';
import { ProfilePage } from '../../../views/ProfilePage';

export default function DashboardProfilePage() {
  const router = useRouter();
  const { studentProfile, saveProfile, profileCompletion, resumeFile, mode } = useSaarthiWorkspace();

  return (
    <ProfilePage
      profile={studentProfile}
      profileCompletion={profileCompletion}
      resumeFile={resumeFile}
      onSaveProfile={saveProfile}
      savedMessage={mode === 'account' ? 'Profile saved to your account.' : undefined}
      lockEmail={mode === 'account'}
      onNavigate={(path) => router.push(path)}
    />
  );
}
