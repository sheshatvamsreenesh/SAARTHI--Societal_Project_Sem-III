import { ShieldCheck } from 'lucide-react';
import { CompanyDetailsForm } from '../../../../components/hr/CompanyDetailsForm';
import { Card, PageHeader, formatDate, statusLabel } from '../../../../components/hr/hrUi';
import { StatusBadge } from '../../../../components/ui/StatusBadge';
import { requireApprovedHr } from '../../../../lib/hr/session';

export const dynamic = 'force-dynamic';

export default async function HrCompanyProfilePage() {
  const state = await requireApprovedHr();
  const { company, membership } = state.status;
  const { data: row } = await state.supabase.from('companies').select('*').eq('id', company.id).maybeSingle();
  const isDemo = row?.is_demo === true;
  const { data: colleagues } = await state.supabase
    .from('company_recruiters')
    .select('full_name, designation, role, status')
    .order('created_at');

  return (
    <div className="space-y-6">
      <PageHeader title="Company Profile" description="Shown to students next to your published opportunities." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#101820]">{company.name}</h2>
              <p className="text-sm text-[#65717D]">{company.website}</p>
            </div>
            {isDemo ? <StatusBadge label="Demo company" tone="amber" showIcon={false} /> : <StatusBadge label="Approved by SAARTHI" tone="green" />}
          </div>
          <CompanyDetailsForm mode="update" initial={{ industry: company.industry, description: company.description, location: company.location }} />
        </Card>
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-3 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#15803D]" /> Verification</h2>
            {isDemo && <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3 mb-3">This is an invented company for demonstrations. Students see a Demo badge, and it is never shown as a verified employer.</p>}
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-[#65717D]">Official email domain</dt><dd className="text-[#101820]">{company.emailDomain}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[#65717D]">Website domain</dt><dd className="text-[#101820]">{company.websiteDomain}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[#65717D]">Domains match</dt><dd className="text-[#101820]">{company.domainMatch ? 'Yes' : 'No (manually reviewed)'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-[#65717D]">Approved on</dt><dd className="text-[#101820]">{formatDate(company.reviewedAt)}</dd></div>
            </dl>
            <p className="text-xs text-[#65717D] mt-3">Company name and website can only be changed by SAARTHI, so that approval cannot be carried over to a different company.</p>
          </Card>
          <Card>
            <h2 className="text-base font-semibold text-[#101820] mb-3">Recruiters</h2>
            <ul className="divide-y divide-[#E6EDF4]">
              {(colleagues ?? []).map((c, i) => (
                <li key={i} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#101820] truncate">{c.full_name || 'Recruiter'}</p>
                    <p className="text-xs text-[#65717D]">{c.designation} · {c.role === 'owner' ? 'Registered the company' : 'Recruiter'}</p>
                  </div>
                  <StatusBadge label={statusLabel(c.status)} tone={c.status === 'approved' ? 'green' : c.status === 'rejected' ? 'red' : 'amber'} showIcon={false} />
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#65717D] mt-3">
              Colleagues join by registering with an @{company.emailDomain} email; SAARTHI approves each recruiter. You are signed in as {membership.fullName || membership.email}.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
