'use client';
import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

export function Protected({ children, requirePlatform }: { children: ReactNode; requirePlatform?: boolean }) {
  const { loading, profile } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    if (!profile) router.replace('/login');
    else if (requirePlatform && !profile.isPlatform) router.replace('/dashboard');
  }, [loading, profile, requirePlatform, router]);

  if (loading) return <div className="text-sm text-ink/50">Loading…</div>;
  if (!profile || (requirePlatform && !profile.isPlatform)) return null;
  return <>{children}</>;
}
