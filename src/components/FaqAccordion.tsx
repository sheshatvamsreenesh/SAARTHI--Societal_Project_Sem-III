'use client';

import React, { useState } from 'react';
import { ChevronDown, Mail, MessageSquare } from 'lucide-react';
import { LANDING_FAQS } from '../data/demoData';
import { BrandLogo } from './BrandLogo';
import { Button } from './ui/Buttons';

interface FaqAccordionProps {
  onOpenContact: () => void;
}

export const FaqAccordion: React.FC<FaqAccordionProps> = ({ onOpenContact }) => {
  const [openId, setOpenId] = useState<string>(LANDING_FAQS[0].id);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? '' : id));
  };

  return (
    <section id="about" className="bg-white py-14 lg:py-16">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8">
        <div className="mb-10 max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#101820] tracking-tight mb-2.5">
            Frequently Asked Questions
          </h2>
          <p className="text-sm sm:text-base text-[#65717D]">
            Clear answers about creating an account, matching your resume, completing skill assessments, and viewing your verification report.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: 6 FAQ Accordion Items */}
          <div className="lg:col-span-7 space-y-3">
            {LANDING_FAQS.map((faq) => {
              const isOpen = openId === faq.id;
              return (
                <div
                  key={faq.id}
                  className={`border rounded-xl transition-colors ${
                    isOpen ? 'border-[#0788F9]/40 bg-[#F1F9FF]/50' : 'border-[#E6EDF4] bg-white'
                  }`}
                >
                  <button
                    type="button"
                    id={`${faq.id}-trigger`}
                    aria-expanded={isOpen}
                    aria-controls={`${faq.id}-panel`}
                    onClick={() => toggleItem(faq.id)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-[#101820]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#0788F9] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={`${faq.id}-panel`}
                      role="region"
                      aria-labelledby={`${faq.id}-trigger`}
                      className="px-5 pb-4 text-sm text-[#65717D] leading-relaxed"
                    >
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Column: SAARTHI Information Card */}
          <div className="lg:col-span-5">
            <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-xl p-7 space-y-5">
              <BrandLogo variant="light" size="md" />

              <div className="space-y-3">
                <h3 className="text-lg font-semibold text-[#101820]">
                  About SAARTHI
                </h3>
                <p className="text-sm text-[#65717D] leading-relaxed">
                  Derived from the Sanskrit word meaning guide or charioteer, SAARTHI supports students and early-career candidates with structured opportunity discovery, transparent resume eligibility checks, and skill verification reports.
                </p>
                <p className="text-sm text-[#65717D] leading-relaxed">
                  Need guidance on assessments or institutional onboarding? Reach out to our support desk.
                </p>
              </div>

              <div className="pt-2 space-y-3">
                <Button variant="primary" fullWidth onClick={onOpenContact}>
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span>Contact SAARTHI Support</span>
                </Button>
                <div className="flex items-center justify-center gap-2 text-xs text-[#65717D]">
                  <Mail className="w-3.5 h-3.5 text-[#0788F9]" aria-hidden="true" />
                  <span>support@saarthi-platform.edu.in</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
