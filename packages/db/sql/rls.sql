-- HMS SaaS — Row-Level Security + audit immutability
-- Run AFTER `prisma migrate` has created the tables.
-- This is the hard tenant-isolation boundary. Application code is defence-in-depth on top.
--
-- Runtime contract: every request runs inside a transaction that does
--   SELECT set_config('app.current_tenant_id', '<uuid>', TRUE);
-- (transaction-local, pool-safe). See packages/db/src/tenant-prisma.ts.

-- ── helper: current tenant from session, NULL-safe (missing setting => NULL => deny) ──
CREATE OR REPLACE FUNCTION app_current_tenant() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_tenant_id', TRUE), '')::uuid
$$;

-- ── apply RLS to every tenant-scoped table ──
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tenant','subscription','module_entitlement','tenant_user','facility',
    'department','provider','patient','patient_identifier','consent',
    'encounter','audit_log',
    'vitals','diagnosis','prescription','prescription_item','doctor_schedule',
    'service_catalog','bill','bill_item','payment'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    -- SAFETY: FORCE so the table OWNER is also subject to RLS. Without this, the
    -- migration/owner role silently bypasses isolation — a classic multi-tenant hole.
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);

    IF t = 'tenant' THEN
      -- the tenant row itself is keyed by id, not tenant_id
      EXECUTE format($f$
        CREATE POLICY tenant_isolation ON %I
        USING (id = app_current_tenant())
        WITH CHECK (id = app_current_tenant());
      $f$, t);
    ELSE
      EXECUTE format($f$
        CREATE POLICY tenant_isolation ON %I
        USING (tenant_id = app_current_tenant())
        WITH CHECK (tenant_id = app_current_tenant());
      $f$, t);
    END IF;
  END LOOP;
END $$;

-- ── audit_log is APPEND-ONLY ──
-- RLS already scopes reads/writes by tenant. Now block mutation entirely.
CREATE OR REPLACE FUNCTION audit_log_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only: % not allowed', TG_OP;
END $$;

CREATE TRIGGER audit_log_no_mutate
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();

-- ── application role: the API connects as this role, NOT the table owner ──
-- (so FORCE RLS applies and the app can never accidentally bypass policies)
-- Create once, then point DATABASE_URL at it:
--   CREATE ROLE hms_app LOGIN PASSWORD '...';
--   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO hms_app;
--   GRANT USAGE ON SCHEMA public TO hms_app;
--   ALTER DEFAULT PRIVILEGES IN SCHEMA public
--     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO hms_app;
-- Super Admin (cross-tenant) uses a SEPARATE privileged path, never this role.
