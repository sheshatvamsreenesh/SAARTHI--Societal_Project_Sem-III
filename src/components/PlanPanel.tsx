'use client';

import React, { useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { changeSimulatedPlan } from '../app/dashboard/actions';
import { useSaarthiWorkspace } from '../context/SaarthiWorkspaceContext';
import { Button } from './ui/Buttons';
import { StatusBadge } from './ui/StatusBadge';

/**
 * Free / Premium (simulated) plan card. No payment is taken: the switch calls a
 * database function that records the plan, and Premium features are checked
 * on the server on every request.
 */
export const PlanPanel: React.FC = () => {
  const { plan, mode, refreshAccount } = useSaarthiWorkspace();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (mode !== 'account') return null;
  const isPremium = plan === 'premium';

  const switchPlan = async () => {
    setBusy(true);
    setMessage(null);
    const result = await changeSimulatedPlan(isPremium ? 'free' : 'premium');
    setBusy(false);
    if (!result.ok) setMessage(result.error);
    else refreshAccount();
  };

  return (
    <section className="bg-white border border-[#E6EDF4] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-[#101820]">Your plan</h2>
          <StatusBadge label={isPremium ? 'Premium (simulated)' : 'Free'} tone={isPremium ? 'green' : 'blue'} showIcon={false} />
          <span className="text-[11px] text-[#65717D]">Demo subscription · no real payment</span>
        </div>
        <p className="text-xs text-[#65717D] leading-relaxed">
          Free: opportunities, resume eligibility, assessments (3 attempts per assessment per day), explanations and learning
          resources. Premium adds unlimited retests and a downloadable PDF progress report.
        </p>
        {message && (
          <p role="alert" className="text-xs text-[#B91C1C]">
            {message}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {isPremium ? (
          <a
            href="/api/report"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-semibold text-white bg-[#0788F9] hover:bg-[#0572D4] rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download PDF Report</span>
          </a>
        ) : (
          <Button size="sm" variant="outline" disabled title="Premium (simulated) feature">
            <Download className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
            <span>PDF Report · Premium</span>
          </Button>
        )}
        <Button size="sm" variant={isPremium ? 'outline' : 'primary'} disabled={busy} onClick={() => void switchPlan()}>
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>{busy ? 'Updating…' : isPremium ? 'Switch to Free' : 'Try Premium (simulated)'}</span>
        </Button>
      </div>
    </section>
  );
};
