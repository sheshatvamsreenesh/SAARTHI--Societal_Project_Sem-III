import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../../../components/BrandLogo';
import { AdminCompanyReview, type AdminCompany } from '../../../components/hr/AdminCompanyReview';
import { HrSignOutButton } from '../../../components/hr/HrSignOutButton';
import { getAccountSession } from '../../../lib/workspace/session';

export const dynamic = 'force-dynamic';

/**
 * Minimal company approval page for SAARTHI administrators (rows in
 * public.platform_admins, added in the SQL Editor). The page and every action
 * are checked in the database by is_platform_admin(); there is no secret or
 * unauthenticated endpoint.
 */
export default async function HrAdminPage() {
  const session = await getAccountSession();
  if (!session) redirect('/hr/login/');
  const { data: isAdmin } = await session.supabase.rpc('is_platform_admin');
  if (isAdmin !== true) redirect('/hr/dashboard/');
  const { data, error } = await session.supabase.rpc('admin_list_companies');
  // Dedicated administrators have no company, so there is no HR workspace to go back to.
  const { error: noWorkspace } = await session.supabase.rpc('hr_account_status');
  const back = noWorkspace ? { href: '/', label: 'Back to SAARTHI Home' } : { href: '/hr/dashboard/', label: 'Back to HR Workspace' };

  return (
    <div className="min-h-screen bg-[#F5F8FB]">
      <header className="h-[72px] bg-white border-b border-[#E6EDF4] px-4 sm:px-8 flex items-center justify-between">
        <Link href="/" aria-label="SAARTHI Home"><BrandLogo variant="light" size="md" /></Link>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-[#65717D] hidden sm:inline">Administrator · Company approvals</span>
          <HrSignOutButton />
        </div>
      </header>
      <main className="max-w-[1100px] mx-auto p-4 sm:p-8 space-y-6">
        <Link href={back.href} className="inline-flex items-center gap-2 text-sm font-medium text-[#65717D] hover:text-[#101820]">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" /> {back.label}
        </Link>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#101820]">Company approvals</h1>
          <p className="text-sm text-[#65717D]">Email verification and matching domains are signals only. Confirm each company and recruiter independently (for example through the company’s official website or phone line) before approving.</p>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4">Companies could not be loaded.</p>
        ) : (
          <AdminCompanyReview companies={(data ?? []) as AdminCompany[]} />
        )}
      </main>
    </div>
  );
}
