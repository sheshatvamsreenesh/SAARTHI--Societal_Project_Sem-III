'use client';

import { usePathname, useRouter } from 'next/navigation';
import { LandingPage } from '../views/LandingPage';

export default function HomePage() {
  const router = useRouter();
  const pathname = usePathname() || '/';

  return <LandingPage currentPath={pathname} onNavigate={(path) => router.push(path)} />;
}
