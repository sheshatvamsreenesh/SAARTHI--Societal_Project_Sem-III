'use client';

import React from 'react';
import { Clock, Crown, Sparkles } from 'lucide-react';
import { formatTrialEnd, usePremiumGate } from './PremiumGate';

/** Header plan indicator. Free accounts get an Upgrade entry point; Premium shows no prompt. */
export const PlanBadge: React.FC = () => {
  const { access, openUpgrade } = usePremiumGate();

  if (access.source === 'premium') {
    return (
      <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] whitespace-nowrap">
        <Crown className="w-3.5 h-3.5" aria-hidden="true" />
        Premium
      </span>
    );
  }

  if (access.source === 'trial') {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border border-[#D8ECFF] bg-[#EFF8FF] text-[#0572D4] whitespace-nowrap"
        title={`Premium trial ends ${formatTrialEnd(access.trialEndsAt)}`}
      >
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Premium trial · ends</span>
        <span className="sm:hidden">Trial ·</span>
        {new Date(access.trialEndsAt ?? '').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden md:inline-flex items-center px-2.5 py-1 text-xs font-semibold rounded border border-[#D8ECFF] bg-[#F1F9FF] text-[#0788F9] whitespace-nowrap">
        Free plan
      </span>
      <button
        type="button"
        onClick={() => openUpgrade()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0788F9] hover:bg-[#0572D4] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
      >
        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Upgrade</span>
      </button>
    </div>
  );
};
