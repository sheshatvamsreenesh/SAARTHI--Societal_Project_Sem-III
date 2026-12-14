'use client';

import { useRouter } from 'next/navigation';
import { withDemoEntry } from '../../lib/auth/demo-navigation';
import { AuthPages } from '../../views/AuthPages';

/** Landing page of the password-reset email link (after /auth/callback/). */
export default function ResetPasswordPage() {
  const router = useRouter();
  return <AuthPages mode="reset-password" onNavigate={withDemoEntry((path) => router.push(path))} />;
}
