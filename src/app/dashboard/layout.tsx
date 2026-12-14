import { redirect } from 'next/navigation';
import { DashboardShell } from '../../components/DashboardShell';
import { SaarthiWorkspaceProvider } from '../../context/SaarthiWorkspaceContext';
import { getDashboardViewer } from '../../lib/auth/viewer';
import { createSupabaseServerClient } from '../../lib/supabase/server';
import { loadAccountWorkspace } from '../../lib/workspace/account-data';

/**
 * Server-side guard for every /dashboard page (in addition to src/proxy.ts):
 * requires a verified Supabase session or the Demo Student Workspace cookie.
 * Signed-in students get their own data (loaded under RLS); the demo
 * workspace keeps the in-memory sample data from the root provider.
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

  if (viewer.kind === 'account') {
    const supabase = await createSupabaseServerClient();
    const snapshot = supabase ? await loadAccountWorkspace(supabase, viewer) : null;
    if (snapshot) {
      return (
        <SaarthiWorkspaceProvider account={snapshot}>
          <DashboardShell viewer={viewer}>{children}</DashboardShell>
        </SaarthiWorkspaceProvider>
      );
    }
  }

  return <DashboardShell viewer={viewer}>{children}</DashboardShell>;
}
