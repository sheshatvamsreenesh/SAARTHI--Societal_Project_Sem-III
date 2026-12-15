'use client';

import React, { useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { changeSimulatedPlan } from '../app/dashboard/actions';
import { useSaarthiWorkspace } from '../context/SaarthiWorkspaceContext';
import { FREE_LIMITS } from '../lib/plans/config';
import { PremiumLockLabel } from './premium/PremiumLock';
import { formatTrialEnd, usePremiumGate } from './premium/PremiumGate';
import { Button } from './ui/Buttons';
import { StatusBadge } from './ui/StatusBadge';

/**
 * Plan card: current plan (Free, Premium demo or Premium trial with its end
 * date), the PDF report and the upgrade entry point. No payment is taken;
 * Premium features are checked on the server on every request.
 */
export const PlanPanel: React.FC = () => {
  const { mode, refreshAccount } = useSaarthiWorkspace();
  const { access, openUpgrade } = usePremiumGate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (mode !== 'account') return null;
  const hasPremium = access.plan === 'premium';

  const switchToFree = async () => {
    setBusy(true);
    setMessage(null);
    const result = await changeSimulatedPlan('free');
    setBusy(false);
    if (!result.ok) setMessage(result.error);
    else refreshAccount();
  };

  return (
    <section className="bg-white border border-[#E6EDF4] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-[#101820]">Your plan</h2>
          <StatusBadge
            label={access.source === 'premium' ? 'Premium (demo)' : access.source === 'trial' ? 'Premium trial' : 'Free'}
            tone={hasPremium ? 'green' : 'blue'}
            showIcon={false}
          />
          <span className="text-[11px] text-[#65717D]">Demo subscription · no real payment</span>
        </div>
        <p className="text-xs text-[#65717D] leading-relaxed">
          {access.source === 'trial'
            ? `Your 3-day Premium trial ends on ${formatTrialEnd(access.trialEndsAt)}. After that your account returns to Free automatically; your results and history stay.`
            : access.source === 'premium'
            ? 'All Premium features are unlocked: detailed skill analysis, career preparation plan, PDF report, and unlimited assessments and eligibility checks.'
            : `Free: opportunities, resume analysis, ${FREE_LIMITS.eligibilityChecksPerDay} new eligibility checks and ${FREE_LIMITS.assessmentAttemptsPerDay} attempts per assessment per day, learning resources and your skill summary. Premium adds the detailed skill analysis, career preparation plan, PDF report and unlimited use.`}
        </p>
        {message && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {message}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {hasPremium ? (
          <a
            href="/api/report"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-semibold text-white bg-[#0788F9] hover:bg-[#0572D4] rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download PDF Report</span>
          </a>
        ) : (
          <Button size="sm" variant="outline" onClick={() => openUpgrade('pdf-report')}>
            <Download className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
            <span>PDF Report</span>
            <PremiumLockLabel />
          </Button>
        )}
        {access.source === 'premium' ? (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void switchToFree()}>
            <span>{busy ? 'Updating…' : 'Switch to Free (demo)'}</span>
          </Button>
        ) : (
          <Button size="sm" variant={access.source === 'trial' ? 'outline' : 'primary'} onClick={() => openUpgrade()}>
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Upgrade to Premium</span>
          </Button>
        )}
      </div>
    </section>
  );
};
