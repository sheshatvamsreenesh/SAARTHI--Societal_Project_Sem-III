import type { SubscriptionPlan } from '../../types/saarthi';

/** Effective plan of a student. Computed from the profile row each time it is read. */
export interface PlanAccess {
  /** Effective plan: 'premium' for the Premium plan or an unexpired trial. */
  plan: SubscriptionPlan;
  /** Why the student has that plan. */
  source: 'free' | 'premium' | 'trial';
  /** ISO timestamps of the one-time trial (null if never started). */
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  /** The trial has been used (running or ended); it cannot be started again. */
  trialUsed: boolean;
  /** False when the trial columns are missing (trial migration not yet applied). */
  trialAvailable: boolean;
}

export const FREE_ACCESS: PlanAccess = {
  plan: 'free',
  source: 'free',
  trialStartedAt: null,
  trialEndsAt: null,
  trialUsed: false,
  trialAvailable: false,
};

function iso(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

/**
 * Mirrors public.has_premium_access(): the Premium plan, or a trial whose end
 * is still in the future. An ended trial therefore reverts to Free as soon as
 * the profile is next read, with no scheduled job.
 */
export function planAccessFromProfile(row: Record<string, unknown> | null, now: number = Date.now()): PlanAccess {
  if (!row) return FREE_ACCESS;
  const trialAvailable = 'trial_started_at' in row;
  const trialStartedAt = iso(row.trial_started_at);
  const trialEndsAt = iso(row.trial_ends_at);
  const trialActive = trialEndsAt !== null && Date.parse(trialEndsAt) > now;
  const isPremiumPlan = row.plan === 'premium';
  return {
    plan: isPremiumPlan || trialActive ? 'premium' : 'free',
    source: isPremiumPlan ? 'premium' : trialActive ? 'trial' : 'free',
    trialStartedAt,
    trialEndsAt,
    trialUsed: trialStartedAt !== null,
    trialAvailable,
  };
}
