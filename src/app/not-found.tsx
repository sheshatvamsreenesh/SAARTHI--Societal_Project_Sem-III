import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export const metadata: Metadata = { title: 'Page not found' };

/** Shown for unknown addresses and whenever a page calls notFound(). */
export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#EFF8FF] flex flex-col">
      <header className="max-w-[1160px] w-full mx-auto px-5 sm:px-8 h-[72px] flex items-center">
        <Link href="/" aria-label="SAARTHI Home"><BrandLogo variant="light" size="md" /></Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[560px] bg-white border border-[#E6EDF4] rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-[0_12px_36px_rgba(16,24,32,0.06)]">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EFF8FF] text-[#0788F9] flex items-center justify-center">
            <Compass className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0788F9]">Error 404</p>
            <h1 className="text-2xl font-bold text-[#101820]">This page could not be found</h1>
            <p className="text-sm text-[#65717D] leading-relaxed">
              The link may be old or mistyped, or the opportunity may no longer be listed.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link href="/" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0788F9] text-white text-sm font-medium hover:bg-[#0572D4]">
              Go to SAARTHI Home <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link href="/opportunities/" className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg border border-[#E6EDF4] text-sm font-medium text-[#101820] hover:border-[#0788F9]/50">
              Browse Opportunities
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
