// HMS SaaS — auth/session service. Resolves the signed-in user's full access picture so the
// frontend can route by role and gate UI. Permissions here mirror what the backend guard enforces.
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { rawPrisma } from '@hms/db/tenant-prisma';

export interface TenantMembership {
  tenantId: string;
  tenantName: string;
  status: string;
  roles: string[];
  permissions: string[];
}
export interface MeResponse {
  id: string;
  email: string;
  fullName: string;
  isPlatform: boolean;
  tenants: TenantMembership[];
}

@Injectable()
export class AuthService {
  async me(userId: string): Promise<MeResponse> {
    const user = await rawPrisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { active: true },
          include: {
            tenant: true,
            roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
          },
        },
      },
    });
    if (!user) throw new UnauthorizedException('Unknown user');

    const tenants: TenantMembership[] = user.memberships.map((m) => {
      const roles = m.roles.map((ur) => ur.role.code);
      const permissions = [
        ...new Set(m.roles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.key))),
      ];
      return { tenantId: m.tenantId, tenantName: m.tenant.name, status: m.tenant.status, roles, permissions };
    });

    return { id: user.id, email: user.email, fullName: user.fullName, isPlatform: user.isPlatform, tenants };
  }
}
