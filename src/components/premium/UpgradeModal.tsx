'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Lock, Sparkles, X } from 'lucide-react';
import { changeSimulatedPlan, startPremiumTrial } from '../../app/dashboard/actions';
import { useSaarthiWorkspace } from '../../context/SaarthiWorkspaceContext';
import {
  DEMO_PRICING,
  PLAN_COMPARISON,
  PREMIUM_FEATURES,
  TRIAL_DAYS,
  formatDemoPrice,
  premiumFeature,
  type PremiumFeatureKey,
} from '../../lib/plans/config';
import { Button } from '../ui/Buttons';
import { formatTrialEnd } from './PremiumGate';

type Step = 'choose' | 'confirm' | 'confirm-trial' | 'trial-started' | 'upgraded';

/**
 * Upgrade dialog: what the locked feature does, Free vs Premium, the one-time
 * 3-day trial and a demo upgrade. No payment is taken; the server records the
 * plan or trial in Supabase and checks it on every Premium request.
 */
export const UpgradeModal: React.FC<{ feature?: PremiumFeatureKey; onClose: () => void }> = ({ feature, onClose }) => {
  const { planAccess, refreshAccount } = useSaarthiWorkspace();
  const [step, setStep] = useState<Step>('choose');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trialEnd, setTrialEnd] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const highlighted = feature ? premiumFeature(feature) : null;
  const isPremiumPlan = planAccess.source === 'premium';
  const onTrial = planAccess.source === 'trial';
  const trialBlockedReason = isPremiumPlan
    ? 'Your account already has Premium.'
    : planAccess.trialUsed
    ? onTrial
      ? `Your trial is active until ${formatTrialEnd(planAccess.trialEndsAt)}.`
      : `Your free trial was used and ended on ${formatTrialEnd(planAccess.trialEndsAt)}.`
    : !planAccess.trialAvailable
    ? 'The free trial is not available yet.'
    : null;

  const startTrial = async () => {
    setBusy(true);
    setError(null);
    const result = await startPremiumTrial();
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setTrialEnd(result.data);
    setStep('trial-started');
    refreshAccount();
  };

  const confirmUpgrade = async () => {
    setBusy(true);
    setError(null);
    const result = await changeSimulatedPlan('premium');
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setStep('upgraded');
    refreshAccount();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#001626]/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#E6EDF4] rounded-t-xl sm:rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white border-b border-[#E6EDF4] px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="w-5 h-5 text-[#0788F9] shrink-0" aria-hidden="true" />
            <h2 id="upgrade-modal-title" className="text-lg font-semibold text-[#101820] truncate">
              {step === 'upgraded' ? 'Premium is active' : step === 'trial-started' ? 'Your Premium trial has started' : 'Upgrade to SAARTHI Premium'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade dialog"
            className="p-1.5 rounded-md text-[#65717D] hover:text-[#101820] hover:bg-[#F1F9FF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-5 space-y-5">
          {step === 'trial-started' || step === 'upgraded' ? (
            <div className="space-y-4">
              <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg p-4 flex items-start gap-3 text-sm text-[#166534]">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <p>
                  {step === 'trial-started'
                    ? `Premium features are unlocked until ${formatTrialEnd(trialEnd)}. After that your account returns to Free automatically; your results and history stay.`
                    : 'Premium (demo) has been recorded on your account and all Premium features are unlocked. No payment was taken.'}
                </p>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PREMIUM_FEATURES.map((f) => (
                  <li key={f.key} className="flex items-center gap-2 text-sm text-[#101820]">
                    <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                    {f.title}
                  </li>
                ))}
              </ul>
              <div className="flex justify-end">
                <Button onClick={onClose}>Continue</Button>
              </div>
            </div>
          ) : (
            <>
              {highlighted && (
                <div className="bg-[#F1F9FF] border border-[#D8ECFF] rounded-lg p-4 flex items-start gap-3">
                  <Lock className="w-4 h-4 text-[#0788F9] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#101820]">{highlighted.title} is a Premium feature</p>
                    <p className="text-sm text-[#4B5865] leading-relaxed">{highlighted.description}</p>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-[#101820]">Free vs Premium</h3>
                <div className="border border-[#E6EDF4] rounded-lg overflow-hidden">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-[#F8FAFC] text-[#65717D]">
                      <tr>
                        <th scope="col" className="text-left font-medium px-3 py-2">Feature</th>
                        <th scope="col" className="text-left font-medium px-3 py-2 w-[26%]">Free</th>
                        <th scope="col" className="text-left font-medium px-3 py-2 w-[22%]">Premium</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6EDF4]">
                      {PLAN_COMPARISON.map((row) => (
                        <tr key={row.label}>
                          <th scope="row" className="text-left font-normal text-[#101820] px-3 py-2">{row.label}</th>
                          <td className="px-3 py-2 text-[#65717D]">
                            {row.free === 'Locked' ? (
                              <span className="inline-flex items-center gap-1 text-[#92400E]">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                Locked
                              </span>
                            ) : (
                              row.free
                            )}
                          </td>
                          <td className="px-3 py-2 text-[#15803D] font-medium">{row.premium}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {step === 'confirm-trial' ? (
                <div className="bg-[#F8FAFC] border border-[#E6EDF4] rounded-lg p-4 space-y-3">
                  <p className="text-sm font-semibold text-[#101820]">Start your {TRIAL_DAYS}-day trial now?</p>
                  <p className="text-sm text-[#4B5865] leading-relaxed">
                    The {TRIAL_DAYS} days begin as soon as you confirm. The trial can be used once per account, costs nothing and never renews.
                  </p>
                  {error && (
                    <p role="alert" className="text-xs text-[#B91C1C]">
                      {error}
                    </p>
                  )}
                  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setStep('choose')} disabled={busy}>
                      Not now
                    </Button>
                    <Button size="sm" onClick={() => void startTrial()} loading={busy}>
                      Start trial now
                    </Button>
                  </div>
                </div>
              ) : step === 'confirm' ? (
                <div className="bg-[#F8FAFC] border border-[#E6EDF4] rounded-lg p-4 space-y-3">
                  <p className="text-sm font-semibold text-[#101820]">Confirm demo upgrade</p>
                  <p className="text-sm text-[#4B5865] leading-relaxed">
                    Premium (demo) at {formatDemoPrice()}. This only records Premium on your SAARTHI account. {DEMO_PRICING.notice}
                  </p>
                  {error && (
                    <p role="alert" className="text-xs text-[#B91C1C]">
                      {error}
                    </p>
                  )}
                  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setStep('choose')} disabled={busy}>
                      Back
                    </Button>
                    <Button size="sm" onClick={() => void confirmUpgrade()} loading={busy}>
                      Confirm demo upgrade
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {onTrial && (
                    <p className="flex items-center gap-2 text-sm text-[#0572D4] bg-[#EFF8FF] border border-[#D8ECFF] rounded-lg px-3 py-2">
                      <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Premium trial active until {formatTrialEnd(planAccess.trialEndsAt)}.
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="border border-[#E6EDF4] rounded-lg p-4 space-y-2.5">
                      <p className="text-sm font-semibold text-[#101820]">{TRIAL_DAYS}-day free trial</p>
                      <p className="text-xs text-[#65717D] leading-relaxed">
                        All Premium features for {TRIAL_DAYS} days, once per account. Your account returns to Free automatically
                        when it ends.
                      </p>
                      {trialBlockedReason ? (
                        <p className="text-xs text-[#65717D]">{trialBlockedReason}</p>
                      ) : (
                        <Button variant="secondary" size="sm" fullWidth onClick={() => setStep('confirm-trial')} disabled={busy}>
                          Start {TRIAL_DAYS}-Day Free Trial
                        </Button>
                      )}
                    </div>
                    <div className="border border-[#0788F9]/40 bg-[#F1F9FF]/50 rounded-lg p-4 space-y-2.5">
                      <p className="text-sm font-semibold text-[#101820]">
                        Premium <span className="font-normal text-[#65717D]">· {formatDemoPrice()} (demo price)</span>
                      </p>
                      <p className="text-xs text-[#65717D] leading-relaxed">{DEMO_PRICING.notice}</p>
                      {isPremiumPlan ? (
                        <p className="text-xs text-[#15803D] font-medium">Already active on your account.</p>
                      ) : (
                        <Button size="sm" fullWidth onClick={() => setStep('confirm')} disabled={busy}>
                          <Sparkles className="w-4 h-4" aria-hidden="true" />
                          <span>Upgrade to Premium</span>
                        </Button>
                      )}
                    </div>
                  </div>
                  {error && (
                    <p role="alert" className="text-xs text-[#B91C1C]">
                      {error}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
