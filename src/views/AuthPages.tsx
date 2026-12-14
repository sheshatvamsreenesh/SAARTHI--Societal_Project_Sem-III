'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Info, Lock, Mail, User } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/ui/Buttons';
import { FormInput } from '../components/ui/FormInput';
import {
  requestPasswordReset,
  signInWithPassword,
  signUpWithPassword,
  updatePassword,
} from '../app/auth/actions';

interface AuthPagesProps {
  mode: 'login' | 'register' | 'forgot-password' | 'reset-password';
  onNavigate: (path: string) => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({ mode, onNavigate }) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [serverNotice, setServerNotice] = useState('');

  // Notices passed in the URL (dashboard redirect, expired email links).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get('error');
    if (error === 'link_expired') {
      setServerNotice(
        'This password reset link is invalid or has expired. Please request a new one below and open it in this same browser.'
      );
    } else if (error === 'link_invalid') {
      setServerNotice(
        'This email link is invalid or has expired. If you have already confirmed your email, please log in below.'
      );
    } else if (mode === 'login' && params.get('next')) {
      setServerNotice(
        'Please log in to continue to your student dashboard, or open the Demo Student Workspace below.'
      );
    }
  }, [mode]);

  const resetMessages = () => {
    setErrors({});
    setServerNotice('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (mode === 'register' && fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name (at least 2 characters).';
    }
    if (
      mode !== 'reset-password' &&
      (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    ) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (mode !== 'forgot-password') {
      if (password.length < 8) {
        nextErrors.password = 'Password must be at least 8 characters long.';
      }
      if ((mode === 'register' || mode === 'reset-password') && password !== confirmPassword) {
        nextErrors.confirmPassword = 'Passwords do not match.';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setServerNotice('');
      return;
    }

    setErrors({});
    setLoading(true);
    setServerNotice('');

    void submitToAuthService();
  };

  const submitToAuthService = async () => {
    try {
      const result =
        mode === 'login'
          ? await signInWithPassword({
              email,
              password,
              next: new URLSearchParams(window.location.search).get('next') ?? undefined,
            })
          : mode === 'register'
          ? await signUpWithPassword({ fullName, email, password })
          : mode === 'forgot-password'
          ? await requestPasswordReset({ email })
          : await updatePassword({ password });

      if (result.ok && result.redirectTo) {
        // Full page load so the new session cookies reach the server.
        window.location.assign(result.redirectTo);
        return;
      }
      setLoading(false);
      if (result.ok && mode === 'register') {
        setPassword('');
        setConfirmPassword('');
      }
      setServerNotice(result.message ?? '');
    } catch {
      setLoading(false);
      setServerNotice(
        'Unable to reach the authentication service right now. Please try again in a moment, or continue with the Demo Student Workspace below.'
      );
    }
  };

  const title =
    mode === 'login'
      ? 'Student Login'
      : mode === 'register'
      ? 'Create Student Account'
      : mode === 'forgot-password'
      ? 'Reset Your Password'
      : 'Set a New Password';

  const subtitle =
    mode === 'login'
      ? 'Sign in to access opportunities, resume checks, and your skill verification report.'
      : mode === 'register'
      ? 'Register to begin discovering opportunities and verifying your career readiness.'
      : mode === 'forgot-password'
      ? 'Enter the email address associated with your SAARTHI student account.'
      : 'Choose a new password for your SAARTHI student account.';

  return (
    <div className="min-h-screen bg-[#EFF8FF] flex flex-col justify-between">
      {/* Top compact bar */}
      <header className="max-w-[1160px] w-full mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0788F9] rounded-md"
          aria-label="Back to SAARTHI Home"
        >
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

      {/* Auth Card */}
      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[460px] bg-white border border-[#E6EDF4] rounded-2xl p-7 sm:p-9 shadow-[0_12px_36px_rgba(16,24,32,0.06)]">
          <div className="mb-7 space-y-2">
            <h1 className="text-2xl font-bold text-[#101820] tracking-tight">{title}</h1>
            <p className="text-sm text-[#65717D] leading-relaxed">{subtitle}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <FormInput
                label="Full Name"
                type="text"
                placeholder="e.g. Aarav Kulkarni"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: '' }));
                }}
                error={errors.fullName}
                icon={<User className="w-4 h-4" />}
                autoComplete="name"
              />
            )}

            {mode !== 'reset-password' && (
            <FormInput
              label="Email Address"
              type="email"
              placeholder="student@college.edu.in"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
              }}
              error={errors.email}
              icon={<Mail className="w-4 h-4" />}
              autoComplete="email"
            />
            )}

            {mode !== 'forgot-password' && (
              <FormInput
                label={mode === 'reset-password' ? 'New Password' : 'Password'}
                type="password"
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                }}
                error={errors.password}
                icon={<Lock className="w-4 h-4" />}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            )}

            {(mode === 'register' || mode === 'reset-password') && (
              <FormInput
                label="Confirm Password"
                type="password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword)
                    setErrors((prev) => ({ ...prev, confirmPassword: '' }));
                }}
                error={errors.confirmPassword}
                icon={<Lock className="w-4 h-4" />}
                autoComplete="new-password"
              />
            )}

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    onNavigate('/forgot-password');
                  }}
                  className="text-xs font-medium text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
            )}

            {serverNotice && (
              <div
                className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-[#92400E] leading-relaxed"
                role="alert"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
                <span>{serverNotice}</span>
              </div>
            )}

            <Button type="submit" fullWidth loading={loading} size="lg">
              <span>
                {mode === 'login'
                  ? 'Login to Account'
                  : mode === 'register'
                  ? 'Create Student Account'
                  : mode === 'forgot-password'
                  ? 'Send Reset Instructions'
                  : 'Update Password'}
              </span>
            </Button>
          </form>

          {/* Honest Demonstration Workspace Preview Option */}
          <div className="mt-6 pt-6 border-t border-[#E6EDF4] space-y-3">
            <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-3.5 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-[#101820]">
                <Info className="w-4 h-4 text-[#0788F9] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong>Frontend Preview Mode:</strong> Explore the student dashboard, resume analyzer, assessments, and skill report with clearly labelled demonstration data.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => onNavigate('/dashboard')}
              >
                <span>Open Demo Student Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>

            <div className="text-center text-sm text-[#65717D]">
              {mode === 'login' && (
                <p>
                  New to SAARTHI?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      onNavigate('/register');
                    }}
                    className="font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
                  >
                    Register here
                  </button>
                </p>
              )}
              {mode === 'register' && (
                <p>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      onNavigate('/login');
                    }}
                    className="font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
                  >
                    Login here
                  </button>
                </p>
              )}
              {(mode === 'forgot-password' || mode === 'reset-password') && (
                <p>
                  Remembered your password?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      resetMessages();
                      onNavigate('/login');
                    }}
                    className="font-semibold text-[#0788F9] hover:text-[#0572D4] cursor-pointer"
                  >
                    Return to Login
                  </button>
                </p>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-[#65717D]">
        © {new Date().getFullYear()} SAARTHI · Career Guidance &amp; Candidate Skill Verification Platform
      </footer>
    </div>
  );
};
