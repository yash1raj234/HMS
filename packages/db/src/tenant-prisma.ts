// HMS SaaS — tenant-scoped Prisma client
// THE critical multi-tenancy glue. RLS in Postgres only isolates if every query runs with
// app.current_tenant_id set. Under a connection pool you CANNOT use a plain `SET` (it leaks to
// whatever request reuses that pooled connection next). The safe pattern is a transaction-local
// setting via set_config(..., TRUE) wrapping the actual query.

import { PrismaClient } from '@prisma/client';

const base = new PrismaClient();

/**
 * Returns a Prisma client bound to one tenant. Every operation is wrapped in a transaction
 * that sets app.current_tenant_id transaction-locally, so RLS policies match the tenant and
 * the setting is discarded when the transaction ends — pool-safe, no cross-tenant bleed.
 *
 * Usage (per request):
 *   const db = forTenant(req.tenantId);
 *   const patients = await db.patient.findMany();   // RLS-scoped automatically
 */
export function forTenant(tenantId: string) {
  if (!tenantId) throw new Error('forTenant: tenantId is required'); // SAFETY: never run unscoped

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          // Interactive transaction: set the tenant, then run the real query, atomically.
          return base.$transaction(async (tx) => {
            await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, TRUE)`;
            // The extended query re-enters on `tx`'s connection because it's inside this txn.
            return query(args);
          });
        },
      },
    },
  });
}

/**
 * Platform/Super-Admin client. Bypasses tenant scoping deliberately and must ONLY be reachable
 * from platform-role code paths (never from tenant request handlers). Connect this via a
 * privileged DB role; audit every cross-tenant action.
 */
export const platformDb = base; // SAFETY: cross-tenant — gate behind isPlatform checks + audit

export { base as rawPrisma };
