import type { Metadata } from 'next';
import { AboutPageClient } from '../../components/pages/AboutPageClient';

export const metadata: Metadata = {
  title: 'About',
  description:
    'About SAARTHI, the career guidance and candidate skill verification platform, with answers to frequently asked questions.',
};

export default function AboutPage() {
  return <AboutPageClient />;
}
