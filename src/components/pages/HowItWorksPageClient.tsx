'use client';

import { useRouter } from 'next/navigation';
import { HowItWorksSection } from '../HowItWorksSection';
import { PublicShell } from '../PublicShell';

/** /how-it-works: the homepage's "How SAARTHI Works" section as its own page. */
export function HowItWorksPageClient() {
  const router = useRouter();
  return (
    <PublicShell>
      <HowItWorksSection headingLevel="h1" onOpenWorkspace={() => router.push('/dashboard')} />
    </PublicShell>
  );
}
