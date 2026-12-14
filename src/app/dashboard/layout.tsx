'use client';

import React, { useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { DashboardLayout } from '../../components/DashboardLayout';
import { useSaarthiWorkspace } from '../../context/SaarthiWorkspaceContext';
import { SAMPLE_OPPORTUNITIES } from '../../data/demoData';

export default function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/dashboard';
  const router = useRouter();
  const { studentProfile } = useSaarthiWorkspace();

  const pageTitle = useMemo(() => {
    if (pathname === '/dashboard' || pathname === '/dashboard/') {
      return 'Student Dashboard Overview';
    }
    if (pathname === '/dashboard/opportunities') {
      return 'Find Opportunities';
    }
    if (pathname.startsWith('/dashboard/opportunities/')) {
      const oppId = pathname.replace('/dashboard/opportunities/', '');
      const selectedOpp = SAMPLE_OPPORTUNITIES.find((o) => o.id === oppId);
      return selectedOpp ? selectedOpp.title : 'Opportunity Details';
    }
    if (pathname.startsWith('/dashboard/applications')) {
      return 'My Applications';
    }
    if (pathname.startsWith('/dashboard/resume')) {
      return 'Resume Upload & Eligibility Analysis';
    }
    if (pathname.startsWith('/dashboard/assessments')) {
      return 'Skill Assessments';
    }
    if (pathname.startsWith('/dashboard/skill-report')) {
      return 'My Skill Verification Report';
    }
    if (pathname.startsWith('/dashboard/resources')) {
      return 'Learning Resources';
    }
    if (pathname.startsWith('/dashboard/profile')) {
      return 'Student Profile';
    }
    return 'Student Dashboard Overview';
  }, [pathname]);

  return (
    <DashboardLayout
      currentPath={pathname}
      onNavigate={(path) => router.push(path)}
      studentProfile={studentProfile}
      pageTitle={pageTitle}
    >
      {children}
    </DashboardLayout>
  );
}
