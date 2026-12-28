'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Building2, LayoutDashboard, LogOut, Menu, ShieldCheck, Users, X } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { signOut } from '../../app/auth/actions';
import { StatusBadge } from '../ui/StatusBadge';

const NAV = [
  { label: 'Overview', path: '/hr/dashboard', icon: LayoutDashboard },
  { label: 'Opportunities', path: '/hr/opportunities', icon: Briefcase },
  { label: 'Candidates', path: '/hr/candidates', icon: Users },
  { label: 'Company Profile', path: '/hr/company-profile', icon: Building2 },
];

const TITLES: [string, string][] = [
  ['/hr/candidates/', 'Candidates'],
  ['/hr/opportunities', 'Opportunities'],
  ['/hr/company-profile', 'Company Profile'],
  ['/hr/dashboard', 'Recruitment Overview'],
];

/** HR workspace chrome: same sidebar / top bar pattern as the student dashboard. */
export const HrShell: React.FC<{
  companyName: string;
  recruiterName: string;
  isDemo?: boolean;
  children: React.ReactNode;
}> = ({ companyName, recruiterName, isDemo = false, children }) => {
  const pathname = usePathname() ?? '';
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const title = TITLES.find(([p]) => pathname.startsWith(p))?.[1] ?? 'HR Portal';

  const logout = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      window.location.assign('/hr/login/');
    }
  };

  const sidebar = (
    <div className="flex flex-col h-full bg-white border-r border-[#E6EDF4]">
      <div className="h-[72px] px-6 flex items-center justify-between border-b border-[#E6EDF4]">
        <Link href="/" aria-label="Return to SAARTHI Landing Page" className="rounded-md">
          <BrandLogo variant="light" size="md" />
        </Link>
        <button type="button" onClick={() => setOpen(false)} className="lg:hidden p-1.5 rounded-md text-[#65717D] hover:bg-[#F1F9FF] cursor-pointer" aria-label="Close sidebar">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="px-6 py-4 border-b border-[#E6EDF4]">
        <p className="text-[11px] uppercase tracking-wide text-[#65717D]">HR Workspace</p>
        <p className="text-sm font-semibold text-[#101820] truncate" title={companyName}>{companyName}</p>
      </div>
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="HR portal navigation">
        {NAV.map(({ label, path, icon: Icon }) => {
          const active = pathname === path || pathname.startsWith(`${path}/`);
          return (
            <Link
              key={path}
              href={`${path}/`}
              onClick={() => setOpen(false)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active ? 'bg-[#EFF8FF] text-[#0788F9] font-semibold' : 'text-[#65717D] hover:bg-[#F1F9FF] hover:text-[#101820]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0788F9]' : 'text-[#65717D]'}`} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-3 border-t border-[#E6EDF4]">
        <button
          type="button"
          onClick={logout}
          disabled={signingOut}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#65717D] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer disabled:opacity-60"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{signingOut ? 'Signing out…' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F8FB] flex">
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">{sidebar}</aside>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-[#001626]/40" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">{sidebar}</aside>
        </div>
      )}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-[72px] bg-white border-b border-[#E6EDF4] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={() => setOpen(true)} className="lg:hidden p-2 rounded-lg text-[#101820] hover:bg-[#F1F9FF] cursor-pointer" aria-label="Open navigation menu">
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#101820] truncate">{title}</p>
              <p className="text-xs text-[#65717D] hidden sm:block truncate">HR Workspace · {companyName}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {isDemo ? (
              <StatusBadge label="Demo company" tone="amber" showIcon={false} />
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> Approved company
              </span>
            )}
            <span className="w-9 h-9 rounded-full bg-[#0788F9] text-white text-xs font-semibold flex items-center justify-center" title={recruiterName} aria-hidden="true">
              {(recruiterName || 'HR').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
            </span>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
