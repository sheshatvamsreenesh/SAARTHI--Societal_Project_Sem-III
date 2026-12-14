'use client';

import { useRouter } from 'next/navigation';
import { AuthPages } from '../../views/AuthPages';

export default function ForgotPasswordPage() {
  const router = useRouter();
  return <AuthPages mode="forgot-password" onNavigate={(path) => router.push(path)} />;
}
