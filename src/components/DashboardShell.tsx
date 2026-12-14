'use client';

import React, { useEffect, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from '../app/auth/actions';
import { useSaarthiWorkspace } from '../context/SaarthiWorkspaceContext';
import { SAMPLE_OPPORTUNITIES } from '../data/demoData';
import type { DashboardViewer } from '../lib/auth/viewer-types';
import { DashboardLayout } from './DashboardLayout';

/**
 * Client shell for every /dashboard page (previously app/dashboard/layout.tsx).
 * The server layout decides who the viewer is; this shell keeps the existing
 * DashboardLayout UI and adds real logout.
 */
export function DashboardShell({
  viewer,
  children,
}: {
  viewer: DashboardViewer;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/dashboard';
  const router = useRouter();
  const { studentProfile, setStudentProfile } = useSaarthiWorkspace();

  // Signed-in students see their own name and email; demo mode keeps the sample student.
  const accountName = viewer.kind === 'account' ? viewer.fullName : '';
  const accountEmail = viewer.kind === 'account' ? viewer.email : '';
  useEffect(() => {
    if (!accountEmail) return;
    setStudentProfile((prev) =>
      prev.email === accountEmail ? prev : { ...prev, fullName: accountName, email: accountEmail }
    );
  }, [accountName, accountEmail, setStudentProfile]);

  const handleLogout = async () => {
    try {
      await signOut();
    } finally {
      window.location.assign('/');
    }
  };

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
      onLogout={handleLogout}
      studentProfile={studentProfile}
      pageTitle={pageTitle}
    >
      {children}
    </DashboardLayout>
  );
}
