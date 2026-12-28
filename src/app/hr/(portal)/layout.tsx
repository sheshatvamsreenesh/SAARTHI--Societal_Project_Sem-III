import { HrShell } from '../../../components/hr/HrShell';
import { requireApprovedHr } from '../../../lib/hr/session';

/**
 * Server-side guard for every HR workspace page (in addition to src/proxy.ts):
 * a verified session, an approved company and an approved membership, all read
 * from the database. The data functions re-check this on every call.
 */
export default async function HrPortalLayout({ children }: { children: React.ReactNode }) {
  const state = await requireApprovedHr();
  // Own company row (RLS). select('*') also works before the is_demo column exists.
  const { data: company } = await state.supabase.from('companies').select('*').eq('id', state.status.company.id).maybeSingle();
  return (
    <HrShell isDemo={company?.is_demo === true} companyName={state.status.company.name} recruiterName={state.status.membership.fullName}>
      {children}
    </HrShell>
  );
}
