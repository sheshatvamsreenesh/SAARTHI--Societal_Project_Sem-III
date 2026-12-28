'use client';

import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { isDemoListing } from '../lib/opportunities/catalog';
import { Opportunity } from '../types/saarthi';
import { StatusBadge } from './ui/StatusBadge';

interface OpportunityCardProps {
  opportunity: Opportunity;
  onSelect: (id: string) => void;
  compact?: boolean;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  onSelect,
  compact = false,
}) => {
  return (
    <article className="bg-white border border-[#E6EDF4] rounded-xl p-5 flex flex-col justify-between transition-all duration-150 hover:border-[#0788F9]/50 hover:shadow-[0_6px_24px_rgba(7,136,249,0.08)]">
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div
            className="w-11 h-11 rounded-lg flex items-center justify-center font-[family-name:var(--font-display)] font-bold text-sm text-white shrink-0"
            style={{ backgroundColor: opportunity.companyAccent }}
            aria-hidden="true"
          >
            {opportunity.companyInitials}
          </div>
          <span className="flex flex-wrap justify-end gap-1.5">
          {isDemoListing(opportunity) && <StatusBadge label="Demo" tone="amber" showIcon={false} />}
          <span className="inline-block px-2.5 py-1 text-xs font-medium text-[#0788F9] bg-[#F1F9FF] border border-[#D8ECFF] rounded whitespace-nowrap shrink-0">
            {opportunity.type}
          </span>
          </span>
        </div>

        <h3 className="text-base font-semibold text-[#101820] leading-snug mb-1">
          {opportunity.title}
        </h3>
        <p className="text-sm font-medium text-[#65717D] mb-3">
          {opportunity.company}
        </p>

        <div className="flex items-center gap-1.5 text-xs text-[#65717D] mb-4">
          <MapPin className="w-3.5 h-3.5 text-[#0788F9] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {opportunity.location} · {opportunity.workMode}
          </span>
        </div>

        {opportunity.source === 'company' && !opportunity.isDemo && (
          <p className="text-[11px] font-medium text-[#15803D] -mt-2 mb-4 truncate">
            Posted on SAARTHI by an approved employer
          </p>
        )}

        {opportunity.source === 'jooble' && (
          <p className="text-[11px] text-[#65717D] -mt-2 mb-4 truncate">
            {opportunity.sourceName ? `${opportunity.sourceName} via Jooble` : 'Live listing via Jooble'} ·{' '}
            {opportunity.stipendOrCtc}
          </p>
        )}

        {!compact && (
          <p className="text-xs text-[#65717D] line-clamp-2 leading-relaxed mb-4">
            {opportunity.summary}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSelect(opportunity.id)}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#0788F9] bg-[#F1F9FF] hover:bg-[#0788F9] hover:text-white rounded-lg border border-[#D8ECFF] hover:border-[#0788F9] transition-colors duration-150 cursor-pointer whitespace-nowrap"
      >
        <span>Browse Opportunity</span>
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </article>
  );
};
