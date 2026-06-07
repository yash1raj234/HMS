// HMS SaaS — authorization layer
// Permissions are "module.action" strings on the request context's roles. Platform Super Admins
// bypass tenant permission checks (they operate above tenants, on audited platform routes only).

import {
  CanActivate, ExecutionContext, Injectable, SetMetadata, ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { rawPrisma } from '@hms/db/tenant-prisma';

export const PERMISSION_KEY = 'required_permission';
/** Decorate a route handler with the permission it needs, e.g. @RequirePermission('patient.write') */
export const RequirePermission = (perm: string) => SetMetadata(PERMISSION_KEY, perm);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string>(PERMISSION_KEY, [
      context.getHandler(), context.getClass(),
    ]);
    if (!required) return true; // no permission declared => open to any authenticated user

    const req = context.switchToHttp().getRequest<Request>();
    const ctx = req.ctx;
    if (!ctx) throw new ForbiddenException('No auth context');

    // Super Admin: full access on platform-gated routes.
    if (ctx.isPlatform) return true;

    // Resolve the user's effective permissions for THIS tenant (RBAC tables, tenant-filtered).
    const membership = await rawPrisma.tenantUser.findUnique({
      where: { tenantId_userId: { tenantId: ctx.tenantId, userId: ctx.userId } },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    const perms = new Set(
      membership?.roles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.key)) ?? [],
    );

    if (!perms.has(required)) {
      throw new ForbiddenException(`Missing permission: ${required}`);
    }
    return true;
  }
}

/** Gate platform-only routes (Super Admin). Use together with a route prefix like /platform/*. */
@Injectable()
export class PlatformGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (!req.ctx?.isPlatform) throw new ForbiddenException('Platform access required');
    return true;
  }
}
