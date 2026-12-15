import { HrShell } from '../../../components/hr/HrShell';
import { requireApprovedHr } from '../../../lib/hr/session';

/**
 * Server-side guard for every HR workspace page (in addition to src/proxy.ts):
 * a verified session, an approved company and an approved membership, all read
 * from the database. The data functions re-check this on every call.
 */
export default async function HrPortalLayout({ children }: { children: React.ReactNode }) {
  const state = await requireApprovedHr();
  const { data: isAdmin } = await state.supabase.rpc('is_platform_admin');
  return (
    <HrShell companyName={state.status.company.name} recruiterName={state.status.membership.fullName} isAdmin={isAdmin === true}>
      {children}
    </HrShell>
  );
}
