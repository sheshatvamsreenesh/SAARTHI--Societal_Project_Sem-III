'use client';

import { useRouter } from 'next/navigation';
import { HrAuthPage } from '../../../views/hr/HrAuthPage';

export default function HrLoginPage() {
  const router = useRouter();
  return <HrAuthPage mode="login" onNavigate={(path) => router.push(path)} />;
}
