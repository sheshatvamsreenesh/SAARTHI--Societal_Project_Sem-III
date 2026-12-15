import type { Metadata } from 'next';
import { HowItWorksPageClient } from '../../components/pages/HowItWorksPageClient';

export const metadata: Metadata = {
  title: 'How It Works',
  description:
    'How SAARTHI works: discover opportunities, check resume eligibility, complete skill verification assessments, and review your skill report.',
};

export default function HowItWorksPage() {
  return <HowItWorksPageClient />;
}
