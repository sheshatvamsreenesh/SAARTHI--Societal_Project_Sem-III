'use client';

import { useRouter } from 'next/navigation';
import { AuthPages } from '../../views/AuthPages';

/** Landing page of the password-reset email link (after /auth/callback/). */
export default function ResetPasswordPage() {
  const router = useRouter();
  return <AuthPages mode="reset-password" onNavigate={(path) => router.push(path)} />;
}
