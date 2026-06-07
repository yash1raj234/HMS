# Run HMS on localhost

## 0. Prereqs (Mac)
```bash
brew install node@22 docker
corepack enable           # pnpm
# start Docker Desktop
```

## 1. Backing services (Postgres + Redis) in Docker
```bash
pnpm services:up          # docker compose up -d
```

## 2. Install + generate
```bash
pnpm install
pnpm --filter @hms/db exec prisma generate   # generates the Prisma client
```

## 3. Create the runtime app role, then set up the DB
```bash
psql "postgresql://postgres:postgres@localhost:5432/hms" -c \
 "CREATE ROLE hms_app LOGIN PASSWORD 'app_pw';
  GRANT USAGE ON SCHEMA public TO hms_app;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO hms_app;"
pnpm db:setup             # migrate -> apply RLS -> seed synthetic tenant
# grant on the now-created tables:
psql "postgresql://postgres:postgres@localhost:5432/hms" -c \
 "GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO hms_app;"
```

## 4. Run the API (dev auth — no Firebase needed locally)
```bash
cp apps/api/.env.example apps/api/.env
pnpm dev:api              # -> http://localhost:3000
```

## 5. Hit it
```bash
curl localhost:3000/health
# Super Admin route (dev header fakes platform identity):
curl localhost:3000/platform/tenants -H "X-Dev-Platform: 1"
curl -X POST localhost:3000/platform/tenants -H "X-Dev-Platform: 1" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Hospital","slug":"test-hosp","planCode":"STARTER"}'
```

## Notes
- `AUTH_MODE=dev` enables the fake-auth middleware. NEVER set this in a deployed env;
  prod uses the Firebase `TenantContextMiddleware`.
- Monorepo gotcha: if imports of `@hms/db` don't resolve, run `prisma generate` (step 2)
  and ensure `pnpm install` linked the workspace.
- No web frontend yet — that's the next slice. This runs the API + DB + Redis locally,
  which is the SaaS backend you'll deploy.
