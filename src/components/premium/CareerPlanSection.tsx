'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, ClipboardCheck, ExternalLink, Target, TrendingUp } from 'lucide-react';
import { getCareerPlan } from '../../app/dashboard/actions';
import type { CareerPlan } from '../../lib/recommendations/career-plan';
import { Button } from '../ui/Buttons';
import { StatusBadge } from '../ui/StatusBadge';
import { LockedPremiumCard } from './PremiumLock';
import { usePremiumGate } from './PremiumGate';

/**
 * Career Preparation Plan (Premium). Free accounts see a locked card; for
 * Premium and trial accounts the plan is built on the server, which checks the
 * plan (and trial expiry) again on every request.
 */
export const CareerPlanSection: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { hasPremium, access, openUpgrade } = usePremiumGate();
  const [plan, setPlan] = useState<CareerPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!hasPremium) {
      setPlan(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getCareerPlan().then((result) => {
      if (cancelled) return;
      setLoading(false);
      if (result.ok) {
        setPlan(result.data);
        return;
      }
      setPlan(null);
      setError(
        result.code === 'PREMIUM_REQUIRED'
          ? 'Your Premium access has ended. Upgrade or refresh the page to see your current plan.'
          : (result as { error: string }).error
      );
    });
    return () => {
      cancelled = true;
    };
  }, [hasPremium, access.trialEndsAt]);

  if (!hasPremium) return <LockedPremiumCard feature="career-plan" />;

  const empty = plan && plan.focusSkills.length === 0 && plan.verifySkills.length === 0 && plan.closestRoles.length === 0;

  return (
    <section className="bg-white border border-[#E6EDF4] rounded-xl p-6 space-y-5" aria-busy={loading}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Target className="w-4 h-4 text-[#0788F9]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#101820]">Career Preparation Plan</h2>
          <StatusBadge label="Premium" tone="green" showIcon={false} />
        </div>
        <span className="text-[11px] text-[#65717D]">Built from your assessments, resume and eligibility checks</span>
      </div>

      {loading && <p className="text-sm text-[#65717D]">Preparing your plan…</p>}
      {error && (
        <div role="alert" className="text-sm text-[#B91C1C] flex flex-wrap items-center gap-3">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={() => openUpgrade('career-plan')}>
            <span>See plans</span>
          </Button>
        </div>
      )}

      {empty && (
        <p className="text-sm text-[#65717D] leading-relaxed">
          There is not enough evidence yet. Take an assessment and run an eligibility check against a listing, and your plan will list the skills to work on, matching resources and your closest roles.
        </p>
      )}

      {plan && !empty && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#101820] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
              Skills to work on first
            </h3>
            {plan.focusSkills.length === 0 ? (
              <p className="text-xs text-[#65717D]">No skill gaps found in your assessments or eligibility checks so far.</p>
            ) : (
              <ul className="space-y-3">
                {plan.focusSkills.map((f) => (
                  <li key={f.skill} className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] space-y-1.5">
                    <p className="text-sm font-semibold text-[#101820]">{f.skill}</p>
                    <ul className="text-xs text-[#92400E] list-disc pl-4 space-y-0.5">
                      {f.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                    {f.resources.length > 0 && (
                      <div className="flex flex-col gap-1 pt-0.5">
                        {f.resources.map((r) => (
                          <a
                            key={r.id}
                            href={r.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0788F9] hover:underline"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {r.title} · {r.provider}
                            </span>
                          </a>
                        ))}
                      </div>
                    )}
                    {f.module && (
                      <button
                        type="button"
                        onClick={() => onNavigate('/dashboard/assessments')}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101820] hover:text-[#0788F9] cursor-pointer"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Re-test with {f.module.title}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-5">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#101820]">Your closest roles</h3>
              {plan.closestRoles.length === 0 ? (
                <p className="text-xs text-[#65717D]">Run an eligibility check on a listing to compare roles.</p>
              ) : (
                <ul className="space-y-2.5">
                  {plan.closestRoles.map((r) => (
                    <li key={r.opportunityId} className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E6EDF4] space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#101820] min-w-0">
                          {r.title} <span className="font-normal text-[#65717D]">· {r.company}</span>
                        </p>
                        <span className="text-[11px] font-semibold text-[#0788F9] whitespace-nowrap tabular-nums">
                          {r.met}/{r.required} required
                        </span>
                      </div>
                      <p className="text-xs text-[#65717D]">
                        {r.statusLabel}
                        {r.missing.length > 0 ? ` · Missing: ${r.missing.join(', ')}` : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#101820]">Resume skills to verify</h3>
              {plan.verifySkills.length === 0 ? (
                <p className="text-xs text-[#65717D]">Every resume skill with a matching assessment has been assessed.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {plan.verifySkills.map((v) => (
                    <span
                      key={v.skill}
                      title={`Assessment: ${v.module.title}`}
                      className="px-3 py-1.5 rounded-lg bg-[#F1F9FF] border border-[#D8ECFF] text-xs font-medium text-[#101820]"
                    >
                      {v.skill}
                    </span>
                  ))}
                </div>
              )}
              {plan.verifySkills.length > 0 && (
                <Button size="sm" variant="outline" onClick={() => onNavigate('/dashboard/assessments')}>
                  <span>Go to assessments</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
