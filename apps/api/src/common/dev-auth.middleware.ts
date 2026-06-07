// HMS SaaS — DEV-ONLY auth. Lets you hit the API on localhost without Firebase set up.
// Activated only when AUTH_MODE=dev. NEVER enable in any deployed environment.
// Send headers to shape the request context:
//   X-Dev-Platform: 1            -> act as Super Admin (platform)
//   X-Dev-User: <uuid>           -> acting user id (defaults to a fixed dev uuid)
//   X-Tenant-Id: <uuid>          -> tenant to scope to (required unless platform)
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { forTenant } from '@hms/db/tenant-prisma';

const DEV_USER = '00000000-0000-0000-0000-0000000000de';

@Injectable()
export class DevAuthMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction) {
    if (process.env.AUTH_MODE !== 'dev') {
      // SAFETY: in non-dev mode this middleware is a no-op; the real Firebase
      // TenantContextMiddleware must be wired instead.
      return next();
    }
    const isPlatform = req.header('X-Dev-Platform') === '1';
    const tenantId = req.header('X-Tenant-Id') ?? '';
    req.ctx = {
      userId: req.header('X-Dev-User') ?? DEV_USER,
      tenantId,
      isPlatform,
      db: forTenant(tenantId || DEV_USER), // tenant-scoped client; platform routes use platformDb
    };
    next();
  }
}
