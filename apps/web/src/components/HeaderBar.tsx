'use client';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { useRouter, usePathname } from 'next/navigation';

export function HeaderBar() {
  const { profile, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const roles = profile?.tenants[0]?.roles ?? [];
  const isPlatform = profile?.isPlatform ?? false;
  const roleLabel = isPlatform ? 'Super Admin'
    : roles.includes('HOSPITAL_ADMIN') ? 'Admin'
    : roles.includes('DOCTOR') ? 'Doctor'
    : roles.includes('RECEPTION') ? 'Reception'
    : roles.includes('NURSE') ? 'Nurse'
    : roles[0] ?? 'Staff';

  // Build nav links based on role
  const navLinks: { href: string; label: string }[] = [];
  if (isPlatform) {
    navLinks.push({ href: '/platform', label: 'Hospitals' });
    navLinks.push({ href: '/patients', label: 'Patients' });
    navLinks.push({ href: '/opd', label: 'OPD' });
    navLinks.push({ href: '/doctor', label: 'Doctor' });
    navLinks.push({ href: '/reception', label: 'Reception' });
    navLinks.push({ href: '/pharmacy', label: 'Pharmacy' });
    navLinks.push({ href: '/inventory', label: 'Inventory' });
    navLinks.push({ href: '/lab', label: 'Lab' });
    navLinks.push({ href: '/ipd', label: 'IPD' });
    navLinks.push({ href: '/admin', label: 'Admin' });
    navLinks.push({ href: '/admin/staff', label: 'Staff' });
    navLinks.push({ href: '/billing', label: 'Billing' });
  } else if (roles.includes('HOSPITAL_ADMIN')) {
    navLinks.push({ href: '/admin', label: 'Dashboard' });
    navLinks.push({ href: '/admin/staff', label: 'Staff' });
    navLinks.push({ href: '/patients', label: 'Patients' });
    navLinks.push({ href: '/opd', label: 'OPD' });
    navLinks.push({ href: '/doctor', label: 'Doctor' });
    navLinks.push({ href: '/reception', label: 'Reception' });
    navLinks.push({ href: '/pharmacy', label: 'Pharmacy' });
    navLinks.push({ href: '/inventory', label: 'Inventory' });
    navLinks.push({ href: '/lab', label: 'Lab' });
    navLinks.push({ href: '/ipd', label: 'IPD' });
    navLinks.push({ href: '/billing', label: 'Billing' });
  } else if (roles.includes('DOCTOR')) {
    navLinks.push({ href: '/doctor', label: 'Dashboard' });
    navLinks.push({ href: '/patients', label: 'Patients' });
  } else if (roles.includes('RECEPTION')) {
    navLinks.push({ href: '/reception', label: 'Dashboard' });
    navLinks.push({ href: '/patients', label: 'Patients' });
    navLinks.push({ href: '/opd', label: 'OPD' });
    navLinks.push({ href: '/billing', label: 'Billing' });
  } else if (roles.includes('NURSE')) {
    navLinks.push({ href: '/patients', label: 'Patients' });
    navLinks.push({ href: '/opd', label: 'OPD' });
  }

  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto max-w-5xl px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="h-7 w-7 rounded-lg bg-primary grid place-items-center text-white font-display text-sm">H</span>
            <span className="font-display text-lg text-ink">HMS</span>
          </Link>
          {profile && (
            <nav className="flex items-center gap-1 text-sm">
              {navLinks.map(link => (
                <Link key={link.href} href={link.href}
                  className={`px-3 py-1.5 rounded-md transition-colors ${
                    pathname?.startsWith(link.href)
                      ? 'bg-primary/10 text-primary-dark font-medium'
                      : 'text-ink/60 hover:text-ink hover:bg-paper'
                  }`}>
                  {link.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
        {profile && (
          <div className="flex items-center gap-4">
            <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary-dark font-medium">{roleLabel}</span>
            <span className="text-sm text-ink/60 hidden sm:inline">{profile.email}</span>
            <button onClick={async () => { await logout(); router.push('/login'); }}
              className="text-sm text-ink/50 hover:text-ink">Sign out</button>
          </div>
        )}
      </div>
    </header>
  );
}
