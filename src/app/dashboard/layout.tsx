import { redirect } from 'next/navigation';
import { DashboardShell } from '../../components/DashboardShell';
import { getDashboardViewer } from '../../lib/auth/viewer';

/**
 * Server-side guard for every /dashboard page (in addition to src/proxy.ts):
 * requires a verified Supabase session or the Demo Student Workspace cookie.
 */
export default async function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await getDashboardViewer();
  if (!viewer) {
    redirect('/login/?next=%2Fdashboard%2F');
  }
  return <DashboardShell viewer={viewer}>{children}</DashboardShell>;
}
