import { redirect } from 'next/navigation';
import { DashboardShell } from '../../components/DashboardShell';
import { SaarthiWorkspaceProvider } from '../../context/SaarthiWorkspaceContext';
import { getDashboardViewer } from '../../lib/auth/viewer';
import { createSupabaseServerClient } from '../../lib/supabase/server';
import { loadAccountWorkspace } from '../../lib/workspace/account-data';

/**
 * Server-side guard for every /dashboard page (in addition to src/proxy.ts):
 * requires a verified Supabase session. Signed-in students get their own
 * data, loaded under RLS.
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

  // HR accounts (registered through /hr/register) use the HR portal, not the student dashboard.
  if (viewer.accountType === 'hr') {
    redirect('/hr/dashboard/');
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    redirect('/login/?next=%2Fdashboard%2F');
  }
  const snapshot = await loadAccountWorkspace(supabase, viewer);
  return (
    <SaarthiWorkspaceProvider account={snapshot}>
      <DashboardShell viewer={viewer}>{children}</DashboardShell>
    </SaarthiWorkspaceProvider>
  );
}
