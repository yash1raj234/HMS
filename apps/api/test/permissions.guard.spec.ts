// Unit test for PermissionsGuard. Mocks @hms/db so it runs without a database.
// Run: pnpm --filter api test
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

const findUnique = jest.fn();
jest.mock('@hms/db/tenant-prisma', () => ({ rawPrisma: { tenantUser: { findUnique } } }));
import { PermissionsGuard, PERMISSION_KEY } from '../src/common/permissions.guard';

function ctxWith(reqCtx: any, requiredPerm?: string) {
  const reflector = new Reflector();
  jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(requiredPerm);
  const guard = new PermissionsGuard(reflector);
  const exec = { switchToHttp: () => ({ getRequest: () => ({ ctx: reqCtx }) }), getHandler: () => null, getClass: () => null } as unknown as ExecutionContext;
  return { guard, exec };
}

describe('PermissionsGuard', () => {
  beforeEach(() => findUnique.mockReset());

  it('allows when no permission is required', async () => {
    const { guard, exec } = ctxWith({ userId: 'u', tenantId: 't', isPlatform: false }, undefined);
    await expect(guard.canActivate(exec)).resolves.toBe(true);
  });

  it('allows platform super admin regardless of permission', async () => {
    const { guard, exec } = ctxWith({ userId: 'u', isPlatform: true }, 'patient.write');
    await expect(guard.canActivate(exec)).resolves.toBe(true);
  });

  it('allows when the user has the required permission', async () => {
    findUnique.mockResolvedValue({ roles: [{ role: { permissions: [{ permission: { key: 'patient.write' } }] } }] });
    const { guard, exec } = ctxWith({ userId: 'u', tenantId: 't', isPlatform: false }, 'patient.write');
    await expect(guard.canActivate(exec)).resolves.toBe(true);
  });

  it('denies when the user lacks the required permission', async () => {
    findUnique.mockResolvedValue({ roles: [{ role: { permissions: [{ permission: { key: 'patient.read' } }] } }] });
    const { guard, exec } = ctxWith({ userId: 'u', tenantId: 't', isPlatform: false }, 'patient.write');
    await expect(guard.canActivate(exec)).rejects.toThrow(ForbiddenException);
  });
});
