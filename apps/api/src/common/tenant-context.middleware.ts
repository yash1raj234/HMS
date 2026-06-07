// HMS SaaS — production auth. Resolves WHO + WHICH TENANT from a verified Firebase token.
// Firebase = authn only; tenant membership + RBAC live in Postgres. Used when AUTH_MODE != dev.
import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { verifyIdToken } from '../auth/firebase';
import { forTenant, rawPrisma } from '@hms/db/tenant-prisma';

declare global {
  namespace Express {
    interface Request {
      ctx?: {
        userId: string;
        tenantId: string;
        isPlatform: boolean;
        db: ReturnType<typeof forTenant>;
      };
    }
  }
}

@Injectable()
export class TenantContextMiddleware implements NestMiddleware {
  async use(req: Request, _res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Missing token');

    let decoded;
    try { decoded = await verifyIdToken(header.slice(7)); }
    catch { throw new UnauthorizedException('Invalid token'); }

    const user = await rawPrisma.user.findUnique({ where: { firebaseUid: decoded.uid } });
    if (!user) throw new UnauthorizedException('User not provisioned'); // staff are created by admins, no self-signup

    const tenantId = req.header('X-Tenant-Id') ?? '';
    if (!user.isPlatform) {
      if (!tenantId) throw new UnauthorizedException('Tenant not specified');
      const membership = await rawPrisma.tenantUser.findUnique({
        where: { tenantId_userId: { tenantId, userId: user.id } },
      });
      // SAFETY: membership check gates access; RLS is the second, harder gate underneath.
      if (!membership || !membership.active) throw new UnauthorizedException('Not a member of tenant');
    }

    req.ctx = {
      userId: user.id,
      tenantId,
      isPlatform: user.isPlatform,
      db: forTenant(tenantId || user.id),
    };
    next();
  }
}
