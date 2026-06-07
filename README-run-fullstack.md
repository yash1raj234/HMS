# Run the full HMS stack on localhost (backend + frontend)

Two app processes (API on :3000, web on :3001) + Docker services (Postgres, Redis).

## One-time setup
```bash
brew install node@22 docker        # + start Docker Desktop
corepack enable                    # pnpm

pnpm install                       # installs api, web, db packages
pnpm services:up                   # Postgres + Redis containers
pnpm --filter @hms/db exec prisma generate

# create the runtime DB role, then build schema + seed
psql "postgresql://postgres:postgres@localhost:5432/hms" -c \
 "CREATE ROLE hms_app LOGIN PASSWORD 'app_pw';
  GRANT USAGE ON SCHEMA public TO hms_app;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO hms_app;"
pnpm db:setup
psql "postgresql://postgres:postgres@localhost:5432/hms" -c \
 "GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO hms_app;"

cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

## Run (every time)
```bash
pnpm dev          # runs BOTH api (:3000) and web (:3001) in parallel
```
Then open **http://localhost:3001** — you'll land on the Super Admin "Hospitals" screen.
Create a hospital, suspend/activate it — every action hits the real API and Postgres (RLS enforced).

Prefer separate terminals? `pnpm dev:api` in one, `pnpm dev:web` in another.

## How the pieces connect
```
Browser :3001  ──>  Next.js (web)  ──fetch──>  NestJS API :3000  ──>  Postgres (RLS) + Redis
                         │                            │
              NEXT_PUBLIC_AUTH_MODE=dev      AUTH_MODE=dev (fake auth)
              sends X-Dev-Platform header    treats request as Super Admin
```
In dev you skip Firebase entirely. For prod you flip both `AUTH_MODE`s off and the web client sends a real Firebase `Authorization: Bearer` token, which the API's `TenantContextMiddleware` verifies.

## Deploy later (no rewrite)
Same processes, env vars repointed: web → Vercel, API → Railway/Render/Fly, Postgres → Neon/Supabase (India region for DPDP), Redis → Upstash, files → S3/R2. Graduate to AWS (ECS/RDS) for the enterprise/data-residency tier.
```
