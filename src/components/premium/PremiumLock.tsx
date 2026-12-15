'use client';

import React from 'react';
import { Lock, Sparkles } from 'lucide-react';
import { premiumFeature, type PremiumFeatureKey } from '../../lib/plans/config';
import { Button } from '../ui/Buttons';
import { usePremiumGate } from './PremiumGate';

/** Small "Premium" label with a lock icon, shown beside restricted features. */
export const PremiumLockLabel: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] whitespace-nowrap ${className}`}
  >
    <Lock className="w-3 h-3" aria-hidden="true" />
    Premium
  </span>
);

/** Placeholder card for a locked Premium section: explains it and opens the upgrade dialog. */
export const LockedPremiumCard: React.FC<{ feature: PremiumFeatureKey; className?: string }> = ({ feature, className = '' }) => {
  const { openUpgrade } = usePremiumGate();
  const info = premiumFeature(feature);
  return (
    <section
      className={`bg-white border border-dashed border-[#D8ECFF] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
      aria-label={`${info.title} (Premium, locked)`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-[#F1F9FF] border border-[#D8ECFF] text-[#0788F9] flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[#101820]">{info.title}</h2>
            <PremiumLockLabel />
          </div>
          <p className="text-sm text-[#65717D] leading-relaxed">{info.description}</p>
        </div>
      </div>
      <Button size="sm" onClick={() => openUpgrade(feature)} className="self-start sm:self-auto">
        <Sparkles className="w-4 h-4" aria-hidden="true" />
        <span>Unlock with Premium</span>
      </Button>
    </section>
  );
};
