'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, landingPath } from '@/lib/auth-context';
export default function Home() {
  const { loading, profile } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    router.replace(profile ? landingPath(profile) : '/login');
  }, [loading, profile, router]);
  return <div className="text-sm text-ink/50">Loading…</div>;
}
