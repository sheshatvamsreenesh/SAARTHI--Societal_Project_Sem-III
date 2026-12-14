'use client';

import { useRouter } from 'next/navigation';
import { withDemoEntry } from '../../lib/auth/demo-navigation';
import { AuthPages } from '../../views/AuthPages';

export default function ForgotPasswordPage() {
  const router = useRouter();
  return <AuthPages mode="forgot-password" onNavigate={withDemoEntry((path) => router.push(path))} />;
}
