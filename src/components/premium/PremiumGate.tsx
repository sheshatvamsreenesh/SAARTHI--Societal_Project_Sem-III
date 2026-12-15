'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useSaarthiWorkspace } from '../../context/SaarthiWorkspaceContext';
import type { PlanAccess } from '../../lib/plans/access';
import type { PremiumFeatureKey } from '../../lib/plans/config';
import { UpgradeModal } from './UpgradeModal';

interface PremiumGateValue {
  access: PlanAccess;
  hasPremium: boolean;
  /** Opens the upgrade dialog, optionally highlighting one Premium feature. */
  openUpgrade: (feature?: PremiumFeatureKey) => void;
}

const PremiumGateContext = createContext<PremiumGateValue | null>(null);

/** Upgrade dialog state for the dashboard. Access itself is always checked on the server. */
export const PremiumGateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { planAccess } = useSaarthiWorkspace();
  const [open, setOpen] = useState(false);
  const [feature, setFeature] = useState<PremiumFeatureKey | undefined>(undefined);

  const openUpgrade = useCallback((key?: PremiumFeatureKey) => {
    setFeature(key);
    setOpen(true);
  }, []);

  const value = useMemo<PremiumGateValue>(
    () => ({ access: planAccess, hasPremium: planAccess.plan === 'premium', openUpgrade }),
    [planAccess, openUpgrade]
  );

  return (
    <PremiumGateContext.Provider value={value}>
      {children}
      {open && <UpgradeModal feature={feature} onClose={() => setOpen(false)} />}
    </PremiumGateContext.Provider>
  );
};

export function usePremiumGate(): PremiumGateValue {
  const ctx = useContext(PremiumGateContext);
  const { planAccess } = useSaarthiWorkspace();
  return ctx ?? { access: planAccess, hasPremium: planAccess.plan === 'premium', openUpgrade: () => undefined };
}

export function formatTrialEnd(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }) + ' IST';
}
