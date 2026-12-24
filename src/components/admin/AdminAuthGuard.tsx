'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminToken } from '@/lib/admin/session';

export default function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const token = useAdminToken();

  useEffect(() => {
    if (token === null) router.replace('/admin/login');
  }, [token, router]);

  if (!token) return null;

  return <>{children}</>;
}
