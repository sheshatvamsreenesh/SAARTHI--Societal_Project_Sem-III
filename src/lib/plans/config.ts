/**
 * Free / Premium plan settings: the single place to change demo pricing,
 * trial length, Free limits and the feature list shown in the upgrade dialog.
 *
 * SAARTHI does not take payments. Prices are demo values, always shown with
 * DEMO_PRICING.notice, and "upgrading" only records the plan in Supabase.
 */

export const DEMO_PRICING = {
  currencySymbol: '₹',
  /** Demo monthly price. Change here only. */
  monthly: 99,
  period: 'month',
  notice: 'Demo pricing for this academic project. No payment is taken and you will not be charged.',
} as const;

export function formatDemoPrice(): string {
  return `${DEMO_PRICING.currencySymbol}${DEMO_PRICING.monthly} / ${DEMO_PRICING.period}`;
}

/** Keep in step with public.premium_trial_length() in the Supabase migration. */
export const TRIAL_DAYS = 3;

export const FREE_LIMITS = {
  /** Enforced in public.start_assessment() (public.free_attempts_per_day()). */
  assessmentAttemptsPerDay: 3,
  /** New eligibility checks (a resume against a listing not checked before) per 24 hours. Enforced in runEligibilityCheck. */
  eligibilityChecksPerDay: 5,
} as const;

export type PremiumFeatureKey = 'detailed-report' | 'career-plan' | 'pdf-report' | 'unlimited-attempts' | 'unlimited-eligibility';

export interface PremiumFeature {
  key: PremiumFeatureKey;
  title: string;
  description: string;
  /** Where the feature lives in the dashboard (for Premium users). */
  path: string;
}

export const PREMIUM_FEATURES: PremiumFeature[] = [
  {
    key: 'detailed-report',
    title: 'Detailed Skill Analysis',
    description:
      'Per-skill results from your assessments: accuracy for each skill that needs improvement and the resume skills you have not yet verified.',
    path: '/dashboard/skill-report',
  },
  {
    key: 'career-plan',
    title: 'Career Preparation Plan',
    description:
      'Recommendations built from your own results: skills to strengthen with matching learning resources, assessments to verify claimed skills, and the roles you are closest to.',
    path: '/dashboard/skill-report',
  },
  {
    key: 'pdf-report',
    title: 'Downloadable PDF Report',
    description: 'A PDF progress report with your profile, resume summary, eligibility results and assessment history.',
    path: '/api/report',
  },
  {
    key: 'unlimited-attempts',
    title: 'Unlimited Assessment Attempts',
    description: `Retake any assessment as often as you like. Free accounts get ${FREE_LIMITS.assessmentAttemptsPerDay} attempts per assessment every 24 hours.`,
    path: '/dashboard/assessments',
  },
  {
    key: 'unlimited-eligibility',
    title: 'Unlimited Eligibility Checks',
    description: `Check your resume against as many listings as you like. Free accounts get ${FREE_LIMITS.eligibilityChecksPerDay} new checks every 24 hours.`,
    path: '/dashboard/resume',
  },
];

export function premiumFeature(key: PremiumFeatureKey): PremiumFeature {
  return PREMIUM_FEATURES.find((f) => f.key === key) ?? PREMIUM_FEATURES[0];
}

/** Rows of the Free vs Premium comparison in the upgrade dialog. */
export const PLAN_COMPARISON: { label: string; free: string; premium: string }[] = [
  { label: 'Browse opportunities, Safe Apply check, save listings', free: 'Included', premium: 'Included' },
  { label: 'Resume upload and analysis', free: 'Included', premium: 'Included' },
  { label: 'Eligibility checks', free: `${FREE_LIMITS.eligibilityChecksPerDay} new per day`, premium: 'Unlimited' },
  { label: 'Assessment attempts', free: `${FREE_LIMITS.assessmentAttemptsPerDay} per assessment per day`, premium: 'Unlimited' },
  { label: 'Learning resources', free: 'Included', premium: 'Included' },
  { label: 'Skill readiness summary', free: 'Included', premium: 'Included' },
  { label: 'Dashboard and application tracking', free: 'Included', premium: 'Included' },
  { label: 'Detailed skill analysis', free: 'Locked', premium: 'Included' },
  { label: 'Career preparation plan', free: 'Locked', premium: 'Included' },
  { label: 'Downloadable PDF report', free: 'Locked', premium: 'Included' },
];
