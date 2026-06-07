# HMS SaaS — Slice 1: Multi-tenant DB Foundation

The load-bearing slice. Tenant isolation via Postgres Row-Level Security — everything else builds on this.

## What's here
| File | Purpose |
|---|---|
| `packages/db/prisma/schema.prisma` | Tenancy, RBAC, patient/encounter spine, audit |
| `packages/db/sql/rls.sql` | RLS policies + audit immutability + app role |
| `packages/db/src/tenant-prisma.ts` | Pool-safe tenant-scoped Prisma client |
| `packages/db/prisma/seed.ts` | Synthetic seed (no real patient data) |
| `apps/api/src/common/tenant-context.middleware.ts` | Firebase JWT → tenant context per request |

## Run order (local)
```bash
# 1. Postgres running, DATABASE_URL set (owner role for migrate)
cd packages/db
npx prisma migrate dev --name init      # creates tables
psql "$DATABASE_URL" -f sql/rls.sql      # applies RLS + audit immutability + app role
npx prisma db seed                       # synthetic demo tenant

# 2. Point the API's runtime DATABASE_URL at the non-owner `hms_app` role (see rls.sql)
#    so FORCE RLS actually applies to it.
```

## How isolation works (the contract)
1. Request arrives → `TenantContextMiddleware` verifies Firebase token, confirms tenant membership, attaches `req.ctx.db = forTenant(tenantId)`.
2. Every query through that client runs inside a transaction that sets `app.current_tenant_id` **transaction-locally** (`set_config(..., TRUE)`) — pool-safe, no cross-tenant bleed.
3. Postgres RLS policies filter every row by `tenant_id = app_current_tenant()`. Even a buggy query can't cross tenants.
4. Super Admin uses `platformDb` + a privileged role on explicitly gated, audited paths only.

## ⚠️ Not yet verified / your next checks
- Schema couldn't be machine-validated in the build sandbox (Prisma engine download blocked). Run `npx prisma validate` and `migrate dev` locally — that's the real check.
- Create the `hms_app` role before pointing the API at it (commented at the bottom of `rls.sql`).
- Add RLS to RBAC tables (`role`, `user_role`) if you decide to query them outside resolved context; right now they're reached only via the trusted middleware path.

## Next slice
Identity/RBAC service + Super Admin (tenant create/suspend/activate), then OPD (appointments → queue → token → schedules).
