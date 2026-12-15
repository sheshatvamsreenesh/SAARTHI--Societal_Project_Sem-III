'use client';

import React from 'react';
import { ArrowRight, ClipboardCheck, FileSearch, FileText, Search } from 'lucide-react';
import { Button } from './ui/Buttons';

const METHODOLOGY_STEPS = [
  {
    step: '01.',
    title: 'Discover Opportunities',
    description:
      'Browse internships and entry-level roles with clearly separated mandatory and preferred skills.',
    icon: Search,
  },
  {
    step: '02.',
    title: 'Resume & Eligibility Check',
    description:
      'Upload your resume to extract qualifications and review requirement alignment transparently.',
    icon: FileText,
  },
  {
    step: '03.',
    title: 'Skill Verification Assessment',
    description:
      'Complete structured technical, scenario-based, and conceptual evaluations tailored to the role.',
    icon: ClipboardCheck,
  },
  {
    step: '04.',
    title: 'Skill Report & Learning',
    description:
      'Review demonstrated skills, identify gaps, and follow targeted learning resources.',
    icon: FileSearch,
  },
];

interface HowItWorksSectionProps {
  onOpenWorkspace: () => void;
  /** 'h1' on the dedicated /how-it-works page, 'h2' inside the homepage. */
  headingLevel?: 'h1' | 'h2';
}

/** The four-stage "How SAARTHI Works" section, shared by the homepage and /how-it-works. */
export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({ onOpenWorkspace, headingLevel = 'h2' }) => {
  const Heading = headingLevel;
  return (
    <section id="how-it-works" className="bg-white py-14 lg:py-16 border-b border-[#E6EDF4]">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-xl">
            <Heading className="text-2xl sm:text-3xl font-bold text-[#101820] tracking-tight mb-2.5">
              How SAARTHI Works
            </Heading>
            <p className="text-sm sm:text-base text-[#65717D] leading-relaxed">
              A structured, four-stage guidance and candidate skill verification workflow separating resume screening from practical skill demonstration.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={onOpenWorkspace}
          >
            <span>Open Student Workspace</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {METHODOLOGY_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="bg-[#F1F9FF]/60 border border-[#E6EDF4] rounded-xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-lg bg-white border border-[#D8ECFF] text-[#0788F9] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="font-[family-name:var(--font-mono)] text-xs font-semibold text-[#0788F9] tabular-nums">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#101820]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#65717D] leading-relaxed">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
