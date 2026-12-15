'use client';

import React from 'react';
import { CheckCircle2, ChevronRight, Lock } from 'lucide-react';
import { PREMIUM_FEATURES } from '../../lib/plans/config';
import { PremiumLockLabel } from './PremiumLock';
import { usePremiumGate } from './PremiumGate';

/**
 * Lists every Premium feature in the dashboard. Free accounts see them with a
 * lock and Premium label (clicking opens the upgrade dialog); Premium accounts
 * open the feature directly.
 */
export const PremiumFeaturesCard: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { hasPremium, openUpgrade } = usePremiumGate();

  return (
    <section className="bg-white border border-[#E6EDF4] rounded-xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#101820]">Premium features</h2>
        <span className="text-[11px] text-[#65717D]">{hasPremium ? 'Included in your plan' : 'Locked on the Free plan'}</span>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {PREMIUM_FEATURES.map((f) => (
          <li key={f.key}>
            <button
              type="button"
              onClick={() => {
                if (!hasPremium) openUpgrade(f.key);
                else if (f.key === 'pdf-report') window.location.assign(f.path);
                else onNavigate(f.path);
              }}
              className="w-full h-full text-left p-3.5 rounded-lg border border-[#E6EDF4] hover:border-[#0788F9]/50 hover:bg-[#F1F9FF]/60 transition-colors cursor-pointer flex items-start gap-3"
              aria-label={hasPremium ? f.title : `${f.title} (Premium, locked)`}
            >
              {hasPremium ? (
                <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold text-[#101820]">{f.title}</span>
                  {!hasPremium && <PremiumLockLabel />}
                </span>
                <span className="block text-xs text-[#65717D] leading-relaxed line-clamp-2">{f.description}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#65717D] shrink-0 mt-0.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
