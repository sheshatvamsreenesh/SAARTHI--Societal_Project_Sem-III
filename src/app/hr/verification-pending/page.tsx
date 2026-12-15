import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Circle, Clock, MailCheck, XCircle } from 'lucide-react';
import { BrandLogo } from '../../../components/BrandLogo';
import { CompanyDetailsForm } from '../../../components/hr/CompanyDetailsForm';
import { HrSignOutButton } from '../../../components/hr/HrSignOutButton';
import { getHrState } from '../../../lib/hr/session';
import type { HrAccountStatus } from '../../../lib/hr/types';

export const dynamic = 'force-dynamic';

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#EFF8FF] flex flex-col">
      <header className="max-w-[1160px] w-full mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between">
        <Link href="/" aria-label="SAARTHI Home"><BrandLogo variant="light" size="md" /></Link>
        <span className="text-sm font-medium text-[#65717D]">HR Portal</span>
      </header>
      <main className="flex-1 flex items-start justify-center px-5 py-10">
        <div className="w-full max-w-[680px] bg-white border border-[#E6EDF4] rounded-2xl p-7 sm:p-9 shadow-[0_12px_36px_rgba(16,24,32,0.06)] space-y-6">
          {children}
        </div>
      </main>
    </div>
  );
}

function Message({ icon, title, children, actions }: { icon: React.ReactNode; title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <>
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-full bg-[#EFF8FF] text-[#0788F9] flex items-center justify-center shrink-0">{icon}</div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-[#101820]">{title}</h1>
          <div className="text-sm text-[#65717D] leading-relaxed space-y-2">{children}</div>
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-3 pt-2">{actions}</div>}
    </>
  );
}

const STEPS: { key: string; label: string }[] = [
  { key: 'registered', label: 'Account registered' },
  { key: 'email', label: 'Official email verified' },
  { key: 'submitted', label: 'Company details submitted for review' },
  { key: 'approved', label: 'Approved by SAARTHI' },
];

function Timeline({ status }: { status: HrAccountStatus }) {
  const s = status.company.status;
  const done: Record<string, boolean> = {
    registered: true,
    email: true,
    submitted: s === 'under_review' || s === 'approved' || s === 'rejected',
    approved: status.approved,
  };
  return (
    <ol className="space-y-2.5">
      {STEPS.map((step) => (
        <li key={step.key} className="flex items-center gap-2.5 text-sm">
          {done[step.key] ? <CheckCircle2 className="w-4 h-4 text-[#15803D]" aria-hidden="true" /> : <Circle className="w-4 h-4 text-[#C3CDD6]" aria-hidden="true" />}
          <span className={done[step.key] ? 'text-[#101820]' : 'text-[#65717D]'}>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function HrVerificationPendingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const state = await getHrState();
  const login = <Link href="/hr/login/" className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#0788F9] text-white text-sm font-medium hover:bg-[#0572D4]">Go to HR Login</Link>;

  if (state.kind === 'signed_out' || state.kind === 'not_configured') {
    return (
      <Frame>
        <Message icon={<MailCheck className="w-5 h-5" />} title={query.registered ? 'Verify your official email' : 'Verification pending'} actions={login}>
          <p>
            {query.registered
              ? 'Your recruiter account was created. We sent a confirmation link to your official company email. Open it to verify your address, then log in to complete your company profile.'
              : 'If you registered recently, open the confirmation link sent to your official company email, then log in to see your company’s verification status.'}
          </p>
          {query.mismatch && (
            <p className="text-[#92400E]">Your email domain does not match the company website domain. This is flagged for manual review and may take longer.</p>
          )}
          <p>Email verification confirms you control the address. It is not proof of employment: SAARTHI reviews every company manually before it can publish opportunities or see candidates.</p>
        </Message>
      </Frame>
    );
  }

  if (state.kind === 'not_hr') {
    return (
      <Frame>
        <Message icon={<AlertTriangle className="w-5 h-5" />} title="This is a student account"
          actions={<><Link href="/dashboard/" className="inline-flex items-center px-5 py-2.5 rounded-lg bg-[#0788F9] text-white text-sm font-medium">Open Student Dashboard</Link><HrSignOutButton /></>}>
          <p>You are signed in with a SAARTHI student account. To recruit on SAARTHI, log out and register a separate HR account with your official company email.</p>
        </Message>
      </Frame>
    );
  }

  if (state.kind !== 'account') {
    const copy = {
      email_not_verified: ['Verify your official email', 'Please open the confirmation link sent to your official email address, then log in again.'],
      public_email: ['Official company email required', 'This account uses a personal email provider. HR accounts must use an official company email address. Please register again with your company email.'],
      invalid_details: ['Company details missing', 'Your registration is missing a valid company name or website. Please register again with complete company details.'],
      unavailable: ['HR portal temporarily unavailable', 'Your company status could not be loaded right now (the HR database setup may still be pending). Please try again later.'],
    }[state.kind];
    return (
      <Frame>
        <Message icon={<AlertTriangle className="w-5 h-5" />} title={copy[0]} actions={<HrSignOutButton />}>
          <p>{copy[1]}</p>
        </Message>
      </Frame>
    );
  }

  const { status } = state;
  if (status.approved) redirect('/hr/dashboard/');
  const { company, membership } = status;

  return (
    <Frame>
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wide text-[#65717D]">Company verification</p>
          <h1 className="text-xl font-bold text-[#101820]">{company.name}</h1>
          <p className="text-sm text-[#65717D]">{company.website} · email domain {company.emailDomain}</p>
        </div>
        <HrSignOutButton />
      </div>

      {!company.domainMatch && (
        <p className="text-sm text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3">
          Domain mismatch: your email domain ({company.emailDomain}) does not match the website domain ({company.websiteDomain}). This is flagged for SAARTHI’s manual review.
        </p>
      )}

      <Timeline status={status} />

      {company.status === 'rejected' ? (
        <Message icon={<XCircle className="w-5 h-5" />} title="Company not approved">
          <p>SAARTHI could not approve this company.{company.reviewNote ? ` Reviewer note: ${company.reviewNote}` : ''}</p>
          <p>Contact the SAARTHI team if you believe this is a mistake.</p>
        </Message>
      ) : membership.status === 'rejected' ? (
        <Message icon={<XCircle className="w-5 h-5" />} title="Recruiter access not approved">
          <p>Your access to this company’s HR workspace was not approved.</p>
        </Message>
      ) : company.status === 'email_verified' && membership.role === 'owner' ? (
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#101820]">Complete your company profile</h2>
            <p className="text-sm text-[#65717D]">Add these details and submit them for manual review. You cannot publish opportunities or see candidates until SAARTHI approves your company.</p>
          </div>
          <CompanyDetailsForm mode="submit" initial={{ industry: company.industry, description: company.description, location: company.location }} />
        </div>
      ) : company.status === 'approved' && membership.status === 'pending' ? (
        <Message icon={<Clock className="w-5 h-5" />} title="Waiting for recruiter approval">
          <p>{company.name} is approved on SAARTHI. Your recruiter access is pending manual approval by SAARTHI.</p>
        </Message>
      ) : (
        <Message icon={<Clock className="w-5 h-5" />} title={company.status === 'under_review' ? 'Under review' : 'Waiting for the company owner'}>
          <p>
            {company.status === 'under_review'
              ? 'Your company details were submitted and are awaiting manual review by SAARTHI. You will be able to publish opportunities and view applicants once approved.'
              : 'The recruiter who registered this company has not yet submitted its details for review.'}
          </p>
        </Message>
      )}
    </Frame>
  );
}
