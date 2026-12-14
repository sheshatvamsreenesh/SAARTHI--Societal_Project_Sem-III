'use client';

import { useRouter } from 'next/navigation';
import { withDemoEntry } from '../../lib/auth/demo-navigation';
import { AuthPages } from '../../views/AuthPages';

export default function LoginPage() {
  const router = useRouter();
  return <AuthPages mode="login" onNavigate={withDemoEntry((path) => router.push(path))} />;
}
