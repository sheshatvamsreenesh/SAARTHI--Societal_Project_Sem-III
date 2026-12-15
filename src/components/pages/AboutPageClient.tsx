'use client';

import { useState } from 'react';
import { ContactDialog } from '../ContactDialog';
import { FaqAccordion } from '../FaqAccordion';
import { PublicShell } from '../PublicShell';
import { StatisticsStrip } from '../StatisticsStrip';

/** /about: the platform pillars and the homepage's About SAARTHI / FAQ section as their own page. */
export function AboutPageClient() {
  const [contactOpen, setContactOpen] = useState(false);
  return (
    <PublicShell>
      <h1 className="sr-only">About SAARTHI</h1>
      <StatisticsStrip />
      <FaqAccordion onOpenContact={() => setContactOpen(true)} />
      <ContactDialog open={contactOpen} onClose={() => setContactOpen(false)} />
    </PublicShell>
  );
}
