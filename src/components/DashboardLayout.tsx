'use client';

import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  FileBarChart2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import { StudentProfile } from '../types/saarthi';
import { BrandLogo } from './BrandLogo';
import { displayStudentName, StudentAvatar } from './ui/StudentAvatar';

interface DashboardLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  /** Ends the session; falls back to returning home when not provided. */
  onLogout?: () => void;
  studentProfile: StudentProfile;
  pageTitle: string;
  /** Plan indicator shown in the header (Free / Premium / trial). */
  planBadge?: React.ReactNode;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  currentPath,
  onNavigate,
  onLogout,
  studentProfile,
  pageTitle,
  planBadge,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const navLinks = [
    { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Find Opportunities', path: '/dashboard/opportunities', icon: Briefcase },
    { label: 'My Applications', path: '/dashboard/applications', icon: FileText },
    { label: 'Assessments', path: '/dashboard/assessments', icon: ClipboardCheck },
    { label: 'My Skill Report', path: '/dashboard/skill-report', icon: FileBarChart2 },
    { label: 'Learning Resources', path: '/dashboard/resources', icon: BookOpen },
    { label: 'Profile', path: '/dashboard/profile', icon: User },
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    onNavigate(
      q
        ? `/dashboard/opportunities?q=${encodeURIComponent(q)}`
        : '/dashboard/opportunities'
    );
  };

  const demoNotifications = [
    {
      id: 'n1',
      title: 'Skill Assessment Scheduled (Demo)',
      detail: 'Frontend Engineering & TypeScript module is ready.',
      target: '/dashboard/assessments',
    },
    {
      id: 'n2',
      title: 'Resume Eligibility Check',
      detail: 'Compare your uploaded resume against role criteria.',
      target: '/dashboard/resume',
    },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E6EDF4]">
      <div className="h-[72px] px-6 flex items-center justify-between border-b border-[#E6EDF4]">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/');
          }}
          className="cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-[#0788F9]"
          aria-label="Return to SAARTHI Landing Page"
        >
          <BrandLogo variant="light" size="md" />
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-[#65717D] hover:bg-[#F1F9FF] cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Student portal navigation">
        {navLinks.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.path === '/dashboard'
              ? currentPath === '/dashboard' || currentPath === '/dashboard/'
              : currentPath.startsWith(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                onNavigate(item.path);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#EFF8FF] text-[#0788F9] font-semibold'
                  : 'text-[#65717D] hover:bg-[#F1F9FF] hover:text-[#101820]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#0788F9]' : 'text-[#65717D]'
                }`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="pt-3 mt-3 border-t border-[#E6EDF4]">
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              onNavigate('/dashboard/resume');
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              currentPath.startsWith('/dashboard/resume')
                ? 'bg-[#EFF8FF] text-[#0788F9] font-semibold'
                : 'text-[#65717D] hover:bg-[#F1F9FF] hover:text-[#101820]'
            }`}
          >
            <FileText
              className={`w-4 h-4 shrink-0 ${
                currentPath.startsWith('/dashboard/resume') ? 'text-[#0788F9]' : 'text-[#65717D]'
              }`}
              aria-hidden="true"
            />
            <span>Resume &amp; Analysis</span>
          </button>
        </div>
      </nav>

      <div className="p-3 border-t border-[#E6EDF4]">
        <button
          type="button"
          onClick={() => (onLogout ? onLogout() : onNavigate('/'))}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#65717D] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F8FB] flex">
      {/* Fixed Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#001626]/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] h-full z-10">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-[72px] bg-white border-b border-[#E6EDF4] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#101820] hover:bg-[#F1F9FF] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#101820] truncate">{pageTitle}</p>
              <p className="text-xs text-[#65717D] hidden sm:block truncate">
                Student Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Quick Search */}
            <form onSubmit={handleSearch} className="hidden md:flex items-center relative w-64">
              <Search
                className="w-4 h-4 text-[#65717D] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search roles or skills..."
                aria-label="Search opportunities in dashboard"
                className="w-full bg-[#F1F9FF] border border-[#E6EDF4] focus:border-[#0788F9] focus:bg-white rounded-lg pl-9 pr-3 py-2 text-xs text-[#101820] placeholder:text-[#65717D] focus:outline-none transition-colors"
              />
            </form>

            {/* Notifications Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Workspace notifications"
                aria-expanded={notifOpen}
                className="relative p-2 rounded-lg border border-[#E6EDF4] bg-white text-[#65717D] hover:text-[#0788F9] hover:border-[#0788F9]/50 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E6EDF4] rounded-xl shadow-lg p-3 z-40 space-y-2">
                  <div className="flex items-center justify-between px-1 pb-1 border-b border-[#E6EDF4]">
                    <span className="text-xs font-semibold text-[#101820]">Workspace Reminders</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[#65717D] hover:text-[#101820] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {demoNotifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate(item.target);
                      }}
                      className="w-full text-left p-2.5 rounded-lg hover:bg-[#F1F9FF] transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[#101820]">{item.title}</p>
                      <p className="text-xs text-[#65717D] mt-0.5">{item.detail}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {planBadge}

            {/* Student Avatar */}
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/profile')}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-[#F1F9FF] transition-colors cursor-pointer"
              aria-label="Open Student Profile"
            >
              <StudentAvatar
                src={studentProfile.avatarUrl}
                fullName={studentProfile.fullName}
                email={studentProfile.email}
                className="w-8 h-8 rounded-full overflow-hidden border border-[#D8ECFF] bg-[#EFF8FF] flex items-center justify-center shrink-0"
                initialsClassName="text-[11px] font-bold text-[#0788F9] leading-none select-none"
                iconClassName="w-4 h-4 text-[#0788F9]"
              />
              <span className="hidden sm:inline text-xs font-semibold text-[#101820] whitespace-nowrap">
                {displayStudentName(studentProfile.fullName)}
              </span>
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
