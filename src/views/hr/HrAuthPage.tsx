'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Briefcase, Building2, CheckCircle2, Globe, Lock, Mail, Phone, User } from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { AccountTypeSwitch } from '../../components/hr/AccountTypeSwitch';
import { Button } from '../../components/ui/Buttons';
import { FormInput } from '../../components/ui/FormInput';
import { hrSignIn, hrSignUp, validateHrRegistration } from '../../app/hr/actions';
import { domainsMatch, isPublicEmailDomain, normalizeDomain } from '../../lib/hr/domain';

interface HrAuthPageProps {
  mode: 'login' | 'register';
  onNavigate: (path: string) => void;
}

const EMPTY = { fullName: '', email: '', password: '', confirmPassword: '', companyName: '', companyWebsite: '', designation: '', phone: '' };

export const HrAuthPage: React.FC<HrAuthPageProps> = ({ mode, onNavigate }) => {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Notices passed in the URL by the email confirmation link.
  useEffect(() => {
    const error = mode === 'login' ? new URLSearchParams(window.location.search).get('error') : null;
    if (error === 'confirmed_elsewhere') {
      setNotice({ tone: 'success', text: 'Your email address is confirmed. The link was opened in a different browser or device, so please log in below to continue.' });
    } else if (error === 'link_invalid') {
      setNotice({ tone: 'error', text: 'This email link is invalid or has expired. If you have already confirmed your email, please log in below.' });
    }
  }, [mode]);

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const emailDomain = normalizeDomain(form.email);
  const websiteDomain = normalizeDomain(form.companyWebsite);
  const showMismatch =
    mode === 'register' && emailDomain.includes('.') && websiteDomain.includes('.') && !isPublicEmailDomain(emailDomain) && !domainsMatch(emailDomain, websiteDomain);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (mode === 'login') {
      const next: Record<string, string> = {};
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Please enter a valid email address.';
      if (form.password.length < 8) next.password = 'Password must be at least 8 characters long.';
      setErrors(next);
      if (Object.keys(next).length) return;
      setLoading(true);
      try {
        const result = await hrSignIn({ email: form.email, password: form.password });
        if (result.ok) {
          window.location.assign(result.data.redirectTo);
          return;
        }
        setNotice({ tone: 'error', text: result.error });
      } catch {
        setNotice({ tone: 'error', text: 'Unable to reach the authentication service right now. Please try again.' });
      }
      setLoading(false);
      return;
    }

    const next = await validateHrRegistration(form);
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setLoading(true);
    try {
      const result = await hrSignUp(form);
      if (result.ok) {
        onNavigate(`/hr/verification-pending?registered=1${result.data.domainMatch ? '' : '&mismatch=1'}`);
        return;
      }
      setNotice({ tone: 'error', text: result.error });
    } catch {
      setNotice({ tone: 'error', text: 'Unable to reach the authentication service right now. Please try again.' });
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#EFF8FF] flex flex-col justify-between">
      <header className="max-w-[1160px] w-full mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between">
        <button type="button" onClick={() => onNavigate('/')} className="cursor-pointer rounded-md" aria-label="Back to SAARTHI Home">
          <BrandLogo variant="light" size="md" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#65717D] hover:text-[#101820] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div
          className={`w-full ${mode === 'register' ? 'max-w-[620px]' : 'max-w-[460px]'} bg-white border border-[#E6EDF4] rounded-2xl p-7 sm:p-9 shadow-[0_12px_36px_rgba(16,24,32,0.06)]`}
        >
          <AccountTypeSwitch active="hr" mode={mode} onNavigate={onNavigate} />
          <div className="mb-7 space-y-2">
            <h1 className="text-2xl font-bold text-[#101820] tracking-tight">{mode === 'login' ? 'HR Login' : 'Register as a Recruiter'}</h1>
            <p className="text-sm text-[#65717D] leading-relaxed">
              {mode === 'login'
                ? 'Sign in to manage your company’s opportunities and applicants on SAARTHI.'
                : 'Use your official company email. Every company is reviewed manually by SAARTHI before it can publish opportunities or see candidates.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormInput label="Full Name" value={form.fullName} onChange={set('fullName')} error={errors.fullName} icon={<User className="w-4 h-4" />} autoComplete="name" maxLength={120} />
                <FormInput label="Designation" placeholder="e.g. Talent Acquisition Lead" value={form.designation} onChange={set('designation')} error={errors.designation} icon={<Briefcase className="w-4 h-4" />} maxLength={120} />
                <FormInput label="Company Name" value={form.companyName} onChange={set('companyName')} error={errors.companyName} icon={<Building2 className="w-4 h-4" />} autoComplete="organization" maxLength={160} />
                <FormInput label="Company Website" placeholder="https://www.company.com" value={form.companyWebsite} onChange={set('companyWebsite')} error={errors.companyWebsite} icon={<Globe className="w-4 h-4" />} autoComplete="url" maxLength={300} />
                <FormInput label="Contact Number" type="tel" placeholder="+91 98xxxxxxxx" value={form.phone} onChange={set('phone')} error={errors.phone} icon={<Phone className="w-4 h-4" />} autoComplete="tel" maxLength={30} />
                <FormInput label="Official Company Email" id="hr-email" type="email" placeholder="you@company.com" value={form.email} onChange={set('email')} error={errors.email} icon={<Mail className="w-4 h-4" />} autoComplete="email" />
              </div>
            )}
            {mode === 'login' && (
              <FormInput label="Official Company Email" id="hr-email" type="email" placeholder="you@company.com" value={form.email} onChange={set('email')} error={errors.email} icon={<Mail className="w-4 h-4" />} autoComplete="email" />
            )}
            <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'space-y-4'}>
              <FormInput label="Password" type="password" placeholder="Minimum 8 characters" value={form.password} onChange={set('password')} error={errors.password} icon={<Lock className="w-4 h-4" />} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
              {mode === 'register' && (
                <FormInput label="Confirm Password" type="password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} icon={<Lock className="w-4 h-4" />} autoComplete="new-password" />
              )}
            </div>

            {showMismatch && (
              <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3 leading-relaxed">
                Your email domain ({emailDomain}) does not match the website domain ({websiteDomain}). You can still register; the
                mismatch is flagged for SAARTHI’s manual review.
              </p>
            )}

            {notice && (
              <div
                role="alert"
                className={`rounded-lg p-3.5 flex items-start gap-2.5 text-xs leading-relaxed border ${
                  notice.tone === 'error' ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]' : 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                }`}
              >
                {notice.tone === 'error' ? <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /> : <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />}
                <span>{notice.text}</span>
              </div>
            )}

            <Button type="submit" fullWidth loading={loading} size="lg">
              {mode === 'login' ? 'Login to HR Portal' : 'Create Recruiter Account'}
            </Button>
          </form>

          <div className="mt-6 pt-6 border-t border-[#E6EDF4] text-center text-sm text-[#65717D] space-y-2">
            {mode === 'login' ? (
              <p>
                New company on SAARTHI?{' '}
                <button type="button" onClick={() => onNavigate('/hr/register')} className="font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer">
                  Register here
                </button>
              </p>
            ) : (
              <p>
                Already registered?{' '}
                <button type="button" onClick={() => onNavigate('/hr/login')} className="font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer">
                  Login here
                </button>
              </p>
            )}
            {mode === 'login' && (
              <button type="button" onClick={() => onNavigate('/forgot-password')} className="text-xs font-medium text-[#0788F9] hover:text-[#0572D4] cursor-pointer">
                Forgot Password?
              </button>
            )}
          </div>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-[#65717D]">
        © {new Date().getFullYear()} SAARTHI · Career Guidance &amp; Candidate Skill Verification Platform
      </footer>
    </div>
  );
};
