'use client';

import { useRouter } from 'next/navigation';
import { AuthPages } from '../../views/AuthPages';

export default function RegisterPage() {
  const router = useRouter();
  return <AuthPages mode="register" onNavigate={(path) => router.push(path)} />;
}
