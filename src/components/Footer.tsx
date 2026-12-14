'use client';

import React from 'react';
import { Mail, MapPin, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  onNavigate: (path: string) => void;
  onScrollToSection?: (sectionId: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, onScrollToSection }) => {
  const goToCategory = (cat: string) => {
    onNavigate(`/opportunities?category=${encodeURIComponent(cat)}`);
  };

  return (
    <footer className="bg-[#001626] text-white">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: Logo & Platform Description */}
          <div className="space-y-4">
            <BrandLogo variant="dark" size="md" />
            <p className="text-sm text-[#B8C7D6] leading-relaxed">
              SAARTHI — Career Guidance and Candidate Skill Verification Platform. Discover opportunities, verify your skills, and prepare for your career with transparent readiness insights.
            </p>
          </div>

          {/* Column 2: Platform Navigation */}
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wide mb-4">
              Platform Navigation
            </h3>
            <ul className="space-y-2.5 text-sm text-[#B8C7D6]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/opportunities')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Browse Opportunities
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    onScrollToSection ? onScrollToSection('how-it-works') : onNavigate('/')
                  }
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    onScrollToSection ? onScrollToSection('about') : onNavigate('/')
                  }
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  About SAARTHI
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Student Workspace (Demo)
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Opportunities & Resources */}
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wide mb-4">
              Opportunities &amp; Resources
            </h3>
            <ul className="space-y-2.5 text-sm text-[#B8C7D6]">
              <li>
                <button
                  type="button"
                  onClick={() => goToCategory('Software Development')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Software Development
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goToCategory('Data Science and AI')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Data Science and AI
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => goToCategory('UI/UX Design')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  UI/UX Design
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/assessments')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Skill Assessments
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/resources')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Learning Resources
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact Information */}
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wide mb-4">
              Contact Information
            </h3>
            <ul className="space-y-3 text-sm text-[#B8C7D6]">
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#0788F9] shrink-0 mt-0.5" aria-hidden="true" />
                <span>support@saarthi-platform.edu.in</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#0788F9] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Career Guidance &amp; Skill Verification Cell, India</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#0788F9] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Phase-I Frontend Architecture Preview</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#94A7BA]">
          <p>© {new Date().getFullYear()} SAARTHI. Career Guidance &amp; Candidate Skill Verification Platform.</p>
          <p>Sample data shown for demonstration; ready for backend API integration.</p>
        </div>
      </div>
    </footer>
  );
};
