import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Opportunities',
  description:
    'Explore internships and early-career opportunities with transparent skill criteria, including live listings from Jooble India.',
};

export default function OpportunitiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
