'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { withDemoEntry } from '../lib/auth/demo-navigation';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

export const PublicShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname() || '/';

  return (
    <div className="min-h-screen bg-[#F5F8FB] flex flex-col">
      <Navbar currentPath={pathname} onNavigate={(path) => router.push(path)} />
      <main className="flex-1">{children}</main>
      <Footer onNavigate={withDemoEntry((path) => router.push(path))} />
    </div>
  );
};
