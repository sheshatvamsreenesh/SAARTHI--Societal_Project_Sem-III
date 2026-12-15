'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { Button } from './ui/Buttons';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

/** The four public pages; each is its own route. */
const NAV_ITEMS: { label: string; path: string }[] = [
  { label: 'Home', path: '/' },
  { label: 'Opportunities', path: '/opportunities' },
  { label: 'How It Works', path: '/how-it-works' },
  { label: 'About', path: '/about' },
];

/** True when `currentPath` is the item's page or one of its sub-pages (e.g. /opportunities/[id]). */
function isActivePath(currentPath: string, itemPath: string): boolean {
  const path = currentPath.length > 1 ? currentPath.replace(/\/+$/, '') : currentPath;
  if (itemPath === '/') return path === '/' || path === '';
  return path === itemPath || path.startsWith(`${itemPath}/`);
}

export const Navbar: React.FC<NavbarProps> = ({ currentPath, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="w-full bg-white border-b border-[#E6EDF4] sticky top-0 z-40">
      <div className="w-full px-5 sm:px-8 lg:px-12 h-[72px] flex items-center justify-between gap-6">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('/')}
          className="shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0788F9] rounded-md"
          aria-label="SAARTHI Home"
        >
          <BrandLogo variant="light" size="md" />
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          className="hidden md:flex items-center justify-center gap-6 lg:gap-10 xl:gap-12 text-sm font-medium text-[#65717D]"
          aria-label="Main navigation"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = isActivePath(currentPath, item.path);
            return (
              <Link
                key={item.label}
                href={item.path}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0788F9] border-[#0788F9]'
                    : 'border-transparent hover:text-[#101820] hover:border-[#D8ECFF]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Auth actions */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('/login')}
            className="px-4 py-2 text-sm font-medium text-[#101820] hover:text-[#0788F9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Login
          </button>
          <Button
            size="sm"
            onClick={() => handleNavClick('/register')}
            className="text-sm px-5 py-2.5"
          >
            Register
          </Button>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-lg text-[#101820] hover:bg-[#F1F9FF] transition-colors cursor-pointer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E6EDF4] bg-white px-5 py-4 space-y-3">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = isActivePath(currentPath, item.path);
              return (
                <Link
                  key={item.label}
                  href={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#F1F9FF] text-[#0788F9]'
                      : 'text-[#101820] hover:bg-[#F1F9FF] hover:text-[#0788F9]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="pt-2 border-t border-[#E6EDF4] flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              fullWidth
              onClick={() => handleNavClick('/login')}
            >
              Login
            </Button>
            <Button
              variant="primary"
              size="sm"
              fullWidth
              onClick={() => handleNavClick('/register')}
            >
              Register
            </Button>
          </div>
        </div>
      )}
    </header>
  );
};
