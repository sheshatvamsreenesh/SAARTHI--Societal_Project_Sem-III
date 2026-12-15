'use client';

import React, { useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from '../app/auth/actions';
import { useSaarthiWorkspace } from '../context/SaarthiWorkspaceContext';
import { SAMPLE_OPPORTUNITIES } from '../data/demoData';
import type { DashboardViewer } from '../lib/auth/viewer-types';
import { DashboardLayout } from './DashboardLayout';
import { PlanBadge } from './premium/PlanBadge';
import { PremiumGateProvider } from './premium/PremiumGate';
import { SaarthiAssistant } from './saarthi-ai/SaarthiAssistant';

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
  const { studentProfile, account } = useSaarthiWorkspace();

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
      const oppId = pathname.replace('/dashboard/opportunities/', '').replace(/\/$/, '');
      const selectedOpp =
        SAMPLE_OPPORTUNITIES.find((o) => o.id === oppId) ??
        account?.saved.find((s) => s.opportunityId === oppId)?.opportunity ??
        account?.applications.find((a) => a.opportunityId === oppId)?.opportunity;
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
  }, [pathname, account]);

  return (
    <PremiumGateProvider>
      <DashboardLayout
        currentPath={pathname}
        onNavigate={(path) => router.push(path)}
        onLogout={handleLogout}
        studentProfile={studentProfile}
        pageTitle={pageTitle}
        planBadge={<PlanBadge />}
      >
        {children}
        {/* Keeps the last content clear of the floating SaarthiAI launcher. */}
        <div aria-hidden="true" className="h-16" />
      </DashboardLayout>
      <SaarthiAssistant currentPath={pathname} onNavigate={(path) => router.push(path)} />
    </PremiumGateProvider>
  );
}
