// Provision a staff/platform user so they can log in.
// Creates the Firebase auth account (email+password) AND the matching DB user + membership/roles.
// Usage:
//   pnpm --filter api provision -- --email a@b.com --password Secret123 --platform
//   pnpm --filter api provision -- --email doc@x.com --password Secret123 --tenant <tenantId> --role DOCTOR
import { createFirebaseUser } from '../auth/firebase';
import { rawPrisma } from '@hms/db/tenant-prisma';

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg('email')!, password = arg('password')!;
  const isPlatform = process.argv.includes('--platform');
  const tenantId = arg('tenant'), roleCode = arg('role');
  if (!email || !password) throw new Error('--email and --password required');

  const fb = await createFirebaseUser(email, password);
  const user = await rawPrisma.user.create({
    data: { firebaseUid: fb.uid, email, fullName: email.split('@')[0], isPlatform },
  });

  if (!isPlatform) {
    if (!tenantId || !roleCode) throw new Error('non-platform users need --tenant and --role');
    const membership = await rawPrisma.tenantUser.create({ data: { tenantId, userId: user.id } });
    const role = await rawPrisma.role.findFirstOrThrow({ where: { tenantId, code: roleCode } });
    await rawPrisma.userRole.create({ data: { tenantUserId: membership.id, roleId: role.id } });
  }
  console.log(`Provisioned ${email} (firebaseUid=${fb.uid}, platform=${isPlatform})`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => rawPrisma.$disconnect());
