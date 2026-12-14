'use client';

import React, { useState } from 'react';
import { Compass, Search, UserCheck } from 'lucide-react';
import { HERO_STUDENT_IMAGE } from '../data/demoData';
import { Button } from './ui/Buttons';

interface HeroSectionProps {
  onSearch: (query: string) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onSearch }) => {
  const [keyword, setKeyword] = useState('');
  const [imageFailed, setImageFailed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(keyword.trim());
  };

  return (
    <section className="bg-[#EFF8FF] border-b border-[#E6EDF4] overflow-hidden">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          {/* Left Column: Headline, Description, Search Interface */}
          <div className="lg:col-span-6 space-y-6">
            <h1 className="text-[clamp(2.2rem,3.8vw,3.3rem)] font-bold text-[#101820] leading-[1.12] tracking-tight text-balance max-w-xl">
              Your Career Journey Starts With SAARTHI.
            </h1>

            <p className="text-base sm:text-lg text-[#65717D] leading-relaxed max-w-lg">
              Discover meaningful opportunities, evaluate your skills and take confident steps towards your career.
            </p>

            <form
              onSubmit={handleSubmit}
              className="bg-white border border-[#E6EDF4] rounded-xl p-2 shadow-[0_6px_24px_rgba(16,24,32,0.04)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-xl"
              role="search"
              aria-label="Search career opportunities"
            >
              <div className="relative flex-1 flex items-center">
                <Search
                  className="w-4 h-4 text-[#65717D] absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Job title or skill keyword (e.g. React, SQL)..."
                  aria-label="Job title or skill keyword"
                  className="w-full bg-transparent pl-10 pr-3 py-2.5 text-sm text-[#101820] placeholder:text-[#65717D]/80 focus:outline-none"
                />
              </div>
              <Button type="submit" size="md" className="sm:px-6">
                Search Opportunities
              </Button>
            </form>

            <p className="text-xs text-[#65717D]">
              Discover opportunities. Verify your skills. Prepare for your career.
            </p>
          </div>

          {/* Right Column: Human-Focused Hero with Concentric Blue Rings & Floating Card */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[430px] aspect-square flex items-center justify-center">
              {/* Outer Concentric Thin Blue Rings */}
              <div
                className="absolute inset-0 rounded-full border border-[#0788F9]/20 pointer-events-none"
                aria-hidden="true"
              />
              <div
                className="absolute inset-6 rounded-full border border-[#0788F9]/30 pointer-events-none"
                aria-hidden="true"
              />
              <div
                className="absolute inset-12 rounded-full bg-[#D8ECFF]/75 border border-[#0788F9]/20 pointer-events-none"
                aria-hidden="true"
              />

              {/* Student Portrait naturally integrated with concentric circular outlines */}
              <div className="relative z-10 w-[78%] h-[82%] rounded-full overflow-hidden ring-2 ring-[#D8ECFF] bg-[#D8ECFF] flex items-center justify-center shadow-[0_12px_32px_rgba(7,136,249,0.12)]">
                {!imageFailed ? (
                  <img
                    src={HERO_STUDENT_IMAGE}
                    alt="Young Indian college student smiling while working on a laptop"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-full object-cover object-[50%_18%]"
                  />
                ) : (
                  <div className="p-6 text-center space-y-3 text-[#101820]">
                    <div className="w-16 h-16 rounded-full bg-white text-[#0788F9] flex items-center justify-center mx-auto">
                      <UserCheck className="w-8 h-8" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold">Student Career Readiness</p>
                  </div>
                )}
              </div>

              {/* Floating Information Card overlapping lower-left portion of the photograph */}
              <div className="absolute z-20 left-2 sm:left-4 bottom-7 bg-white border border-[#E6EDF4] rounded-xl px-4 py-3 shadow-[0_10px_28px_rgba(16,24,32,0.09)] flex items-center gap-3 max-w-[235px]">
                <div className="w-9 h-9 rounded-lg bg-[#EFF8FF] text-[#0788F9] flex items-center justify-center shrink-0">
                  <Compass className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#101820] leading-tight">
                    Explore New Opportunities
                  </p>
                  <p className="text-[11px] text-[#65717D] mt-0.5 leading-snug">
                    Build your career with verified skills
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
