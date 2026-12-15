'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { CategoryCard } from '../components/CategoryCard';
import { ContactDialog } from '../components/ContactDialog';
import { FaqAccordion } from '../components/FaqAccordion';
import { Footer } from '../components/Footer';
import { HeroSection } from '../components/HeroSection';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { Navbar } from '../components/Navbar';
import { OpportunityCard } from '../components/OpportunityCard';
import { StatisticsStrip } from '../components/StatisticsStrip';
import { OPPORTUNITY_CATEGORIES, SAMPLE_OPPORTUNITIES } from '../data/demoData';
import { OpportunityTab } from '../types/saarthi';

interface LandingPageProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ currentPath, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<OpportunityTab>('recent');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);

  const [contactOpen, setContactOpen] = useState(false);

  const visibleOpportunities = useMemo(() => {
    const primary = SAMPLE_OPPORTUNITIES.filter((o) => o.tabGroup === activeTab);
    const secondary = SAMPLE_OPPORTUNITIES.filter((o) => o.tabGroup !== activeTab);
    return [...primary, ...secondary].slice(0, 8);
  }, [activeTab]);

  const handleHeroSearch = (query: string) => {
    if (query) {
      onNavigate(`/opportunities?q=${encodeURIComponent(query)}`);
    } else {
      onNavigate('/opportunities');
    }
  };

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError('Please enter a valid email address.');
      setNewsletterSubmitted(false);
      return;
    }
    setNewsletterError('');
    setNewsletterSubmitted(true);
  };



  return (
    <div className="min-h-screen w-full bg-white flex flex-col overflow-x-clip">
      <Navbar currentPath={currentPath} onNavigate={onNavigate} />

      <main className="flex-1 w-full">
          {/* C. Hero Section */}
          <HeroSection onSearch={handleHeroSearch} />

          {/* D. Statistics / Pillars Strip */}
          <StatisticsStrip />

          {/* E. Featured Opportunities Section */}
          <section className="bg-white py-14 lg:py-16 border-b border-[#E6EDF4]">
            <div className="max-w-[1160px] mx-auto px-5 sm:px-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
                <div className="max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#101820] tracking-tight">
                    Discover Opportunities With SAARTHI
                  </h2>
                </div>
                <div className="max-w-md space-y-1">
                  <p className="text-sm sm:text-base text-[#65717D] leading-relaxed">
                    Explore clearly structured internships and early-career tracks with transparent skill criteria. Sample demonstration listings are shown below.
                  </p>
                </div>
              </div>

              {/* Tabs + View All */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                <div
                  className="inline-flex items-center p-1 bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg self-start"
                  role="tablist"
                  aria-label="Opportunity feed tabs"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'recent'}
                    onClick={() => setActiveTab('recent')}
                    className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === 'recent'
                        ? 'bg-[#0788F9] text-white shadow-xs'
                        : 'text-[#65717D] hover:text-[#101820]'
                    }`}
                  >
                    Recent Opportunities
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'featured'}
                    onClick={() => setActiveTab('featured')}
                    className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === 'featured'
                        ? 'bg-[#0788F9] text-white shadow-xs'
                        : 'text-[#65717D] hover:text-[#101820]'
                    }`}
                  >
                    Featured Opportunities
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('/opportunities')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0788F9] hover:text-[#0572D4] transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <span>View all opportunities</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* 4-column x 2-row Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {visibleOpportunities.map((opportunity) => (
                  <OpportunityCard
                    key={`${activeTab}-${opportunity.id}`}
                    opportunity={opportunity}
                    onSelect={(id) => onNavigate(`/opportunities/${id}`)}
                    compact
                  />
                ))}
              </div>
            </div>
          </section>

          {/* F. Opportunity Categories */}
          <section className="bg-[#F1F9FF] py-14 lg:py-16 border-b border-[#E6EDF4]">
            <div className="max-w-[1160px] mx-auto px-5 sm:px-8">
              <div className="text-center max-w-2xl mx-auto mb-10">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#101820] tracking-tight mb-3">
                  Explore Opportunities By Category
                </h2>
                <p className="text-sm sm:text-base text-[#65717D] leading-relaxed">
                  Select a career domain to inspect matching opportunities, mandatory skill baselines, and aligned assessment tracks.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {OPPORTUNITY_CATEGORIES.map((category) => (
                  <CategoryCard
                    key={category.id}
                    category={category}
                    onSelect={(categoryName) =>
                      onNavigate(`/opportunities?category=${encodeURIComponent(categoryName)}`)
                    }
                  />
                ))}
              </div>
            </div>
          </section>

          {/* Approved Project Methodology (How It Works) */}
          <HowItWorksSection onOpenWorkspace={() => onNavigate('/dashboard')} />

          {/* G. FAQ Section */}
          <FaqAccordion onOpenContact={() => setContactOpen(true)} />

          {/* H. Newsletter Section */}
          <section className="bg-[#0788F9] py-12 px-5 sm:px-8">
            <div className="max-w-[1160px] mx-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
              <div className="max-w-md space-y-2 text-white">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Stay Updated With SAARTHI
                </h2>
                <p className="text-sm text-white/90 leading-relaxed">
                  Receive notifications when new sample career tracks, skill verification modules, and learning guides are added.
                </p>
              </div>

              <div className="w-full lg:max-w-md space-y-2">
                <form
                  onSubmit={handleNewsletterSubmit}
                  className="bg-white rounded-xl p-1.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-sm"
                  noValidate
                >
                  <div className="relative flex-1 flex items-center">
                    <Mail
                      className="w-4 h-4 text-[#65717D] absolute left-3 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => {
                        setNewsletterEmail(e.target.value);
                        setNewsletterError('');
                      }}
                      placeholder="Enter your student or academic email"
                      aria-label="Email address for SAARTHI updates"
                      className="w-full bg-transparent pl-9 pr-3 py-2.5 text-sm text-[#101820] placeholder:text-[#65717D]/80 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#001626] hover:bg-[#0B2A42] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Subscribe
                  </button>
                </form>

                {newsletterError && (
                  <p className="text-xs text-white font-medium">{newsletterError}</p>
                )}
                {newsletterSubmitted && (
                  <p className="text-xs text-white/95 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Preview notice: Email alert preference validated locally. Connect a backend mailing service to send real updates.
                    </span>
                  </p>
                )}
              </div>
            </div>
          </section>
      </main>

      {/* I. Deep Navy Footer */}
      <Footer onNavigate={onNavigate} />

      {/* Contact Inquiry Modal */}
      <ContactDialog open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  );
};
