import React from 'react';
import { BookOpen, Briefcase, ClipboardCheck } from 'lucide-react';

export const StatisticsStrip: React.FC = () => {
  const pillars = [
    {
      icon: Briefcase,
      title: 'Career Opportunities',
      description: 'Curated internships and entry-level roles with transparent skill criteria.',
    },
    {
      icon: ClipboardCheck,
      title: 'Skill Assessments',
      description: 'Structured evaluations designed to demonstrate your practical capabilities.',
    },
    {
      icon: BookOpen,
      title: 'Learning Resources',
      description: 'Focused study pathways aligned with missing or developing skill areas.',
    },
  ];

  return (
    <section className="bg-[#D8ECFF] border-b border-[#C5E0FA]" aria-label="Platform Pillars">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-10">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-white text-[#0788F9] flex items-center justify-center shrink-0 shadow-[0_2px_10px_rgba(7,136,249,0.12)]">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold text-[#101820]">
                    {item.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#4B5865] leading-snug mt-0.5">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
