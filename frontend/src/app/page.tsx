'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { LoadingPage } from '@/components/ui';

export default function Home() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      if (user) {
        router.push('/recruiter');
      } else {
        router.push('/login');
      }
    }
  }, [user, isLoading, router]);

  return <LoadingPage />;
}
