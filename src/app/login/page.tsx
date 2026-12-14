'use client';

import { useRouter } from 'next/navigation';
import { AuthPages } from '../../views/AuthPages';

export default function LoginPage() {
  const router = useRouter();
  return <AuthPages mode="login" onNavigate={(path) => router.push(path)} />;
}
