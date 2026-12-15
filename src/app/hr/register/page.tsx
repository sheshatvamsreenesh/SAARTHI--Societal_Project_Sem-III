'use client';

import { useRouter } from 'next/navigation';
import { HrAuthPage } from '../../../views/hr/HrAuthPage';

export default function HrRegisterPage() {
  const router = useRouter();
  return <HrAuthPage mode="register" onNavigate={(path) => router.push(path)} />;
}
