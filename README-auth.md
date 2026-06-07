# Auth & Login — setup and testing

Real Firebase auth now replaces the dev shim. You can run in **dev mode** (no Firebase) or
**real mode** (full login). Both use the same role-based routing.

## Run in DEV mode (fastest — no Firebase needed)
Keep `AUTH_MODE=dev` (API `.env`) and `NEXT_PUBLIC_AUTH_MODE=dev` (web `.env.local`).
`pnpm dev` → http://localhost:3001 logs you straight in as Super Admin → /platform.
Good for building Phase 2 UI without auth friction.

## Run in REAL mode (full login system)
1. **Create a Firebase project** → enable Email/Password sign-in.
2. **Service account** (API): Project Settings → Service Accounts → generate key. Put the JSON
   (or base64 of it) in API `.env`:
   ```
   AUTH_MODE=prod
   FIREBASE_SERVICE_ACCOUNT='{...the service account json...}'
   ```
3. **Web config**: Project Settings → your web app. Put keys in web `.env.local`:
   ```
   NEXT_PUBLIC_AUTH_MODE=prod
   NEXT_PUBLIC_FIREBASE_API_KEY=...
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
   ```
4. **Provision users** (creates the Firebase account + our DB user/membership/roles):
   ```bash
   # a platform super admin
   pnpm --filter api provision -- --email admin@hms.dev --password Secret123! --platform
   # a doctor in a tenant (get <tenantId> from the platform screen or DB)
   pnpm --filter api provision -- --email doc@clinic.dev --password Secret123! --tenant <tenantId> --role DOCTOR
   ```
5. `pnpm dev` → http://localhost:3001 → **/login**. Sign in. You're routed by role:
   Super Admin → /platform, Doctor → /doctor, Reception → /reception, else → /dashboard.

## How authorization flows
```
login (Firebase)  →  ID token  →  GET /auth/me (token verified, membership+roles resolved)
                                         │
                          frontend stores profile, routes by role, gates UI
                          every API call sends Bearer token + X-Tenant-Id
                          backend re-checks permission in PermissionsGuard + RLS
```
Frontend role gating is **convenience only** — the backend guard + Postgres RLS are the real
enforcement. Never trust the client.

## Tests
- `pnpm --filter api test` → PermissionsGuard unit tests (allow/deny/platform-bypass).
- The tenant-isolation proof (`pnpm --filter @hms/db proof`) still gates CI.

## What's intentionally minimal (note for later)
- No password reset / MFA UI yet (Firebase supports both — wire when needed).
- No self-signup: staff are provisioned by admins (correct for a clinical system).
- Staff-management UI (invite users from the browser) is a Phase 2 screen; for now use the
  `provision` script.
