// HMS SaaS — tenant isolation PROOF against real Postgres (no Prisma; raw SQL for precision).
// This is the P0 security test. It proves: (1) a tenant-scoped connection sees ONLY its own rows,
// (2) no context => zero rows (deny by default), (3) WITH CHECK blocks cross-tenant inserts,
// (4) audit_log is append-only. Run via: ADMIN_URL=... APP_URL=... node tenant-isolation.proof.mjs
import pg from 'pg';

const ADMIN_URL = process.env.ADMIN_URL; // superuser — bypasses RLS, used for setup only
const APP_URL = process.env.APP_URL;     // hms_app non-superuser — subject to FORCE RLS

let passed = 0, failed = 0;
const ok = (name, cond) => { cond ? (passed++, console.log(`  ✓ ${name}`)) : (failed++, console.error(`  ✗ ${name}`)); };

async function setupSchema(admin) {
  // Minimal slice of the real schema — same columns/policies as prisma + sql/rls.sql.
  await admin.query(`
    DROP TABLE IF EXISTS patient, audit_log, tenant CASCADE;
    CREATE TABLE tenant (id uuid PRIMARY KEY, name text NOT NULL);
    CREATE TABLE patient (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenant(id),
      full_name text NOT NULL
    );
    CREATE TABLE audit_log (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES tenant(id),
      action text NOT NULL
    );

    CREATE OR REPLACE FUNCTION app_current_tenant() RETURNS uuid
      LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.current_tenant_id', TRUE),'')::uuid $$;

    ALTER TABLE tenant  ENABLE ROW LEVEL SECURITY; ALTER TABLE tenant  FORCE ROW LEVEL SECURITY;
    ALTER TABLE patient ENABLE ROW LEVEL SECURITY; ALTER TABLE patient FORCE ROW LEVEL SECURITY;
    ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY; ALTER TABLE audit_log FORCE ROW LEVEL SECURITY;

    CREATE POLICY iso ON tenant  USING (id = app_current_tenant()) WITH CHECK (id = app_current_tenant());
    CREATE POLICY iso ON patient USING (tenant_id = app_current_tenant()) WITH CHECK (tenant_id = app_current_tenant());
    CREATE POLICY iso ON audit_log USING (tenant_id = app_current_tenant()) WITH CHECK (tenant_id = app_current_tenant());

    CREATE OR REPLACE FUNCTION audit_immutable() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN RAISE EXCEPTION 'audit_log is append-only: %', TG_OP; END $$;
    DROP TRIGGER IF EXISTS audit_no_mutate ON audit_log;
    CREATE TRIGGER audit_no_mutate BEFORE UPDATE OR DELETE ON audit_log
      FOR EACH ROW EXECUTE FUNCTION audit_immutable();

    DO $$ BEGIN
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='hms_app') THEN
        CREATE ROLE hms_app LOGIN PASSWORD 'app_pw';
      END IF;
    END $$;
    GRANT USAGE ON SCHEMA public TO hms_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO hms_app;
  `);
}

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';

async function seed(admin) { // superuser bypasses RLS
  await admin.query(`INSERT INTO tenant (id,name) VALUES ($1,'Hosp A'),($2,'Hosp B')`, [A, B]);
  await admin.query(`INSERT INTO patient (tenant_id,full_name) VALUES ($1,'Asha A'),($2,'Ravi B')`, [A, B]);
  await admin.query(`INSERT INTO audit_log (tenant_id,action) VALUES ($1,'seed')`, [A]);
}

// Run a query inside a transaction with tenant context set transaction-locally (the prod pattern).
async function asTenant(app, tenantId, fn) {
  await app.query('BEGIN');
  try {
    if (tenantId) await app.query(`SELECT set_config('app.current_tenant_id',$1,TRUE)`, [tenantId]);
    return await fn();
  } finally { await app.query('ROLLBACK'); }
}

async function main() {
  const admin = new pg.Client(ADMIN_URL); await admin.connect();
  await setupSchema(admin); await seed(admin);
  const app = new pg.Client(APP_URL); await app.connect();

  console.log('Tenant isolation proof:');

  await asTenant(app, A, async () => {
    const r = await app.query('SELECT full_name FROM patient');
    ok('tenant A sees only its own patient', r.rows.length === 1 && r.rows[0].full_name === 'Asha A');
  });

  await asTenant(app, B, async () => {
    const r = await app.query('SELECT full_name FROM patient');
    ok('tenant B sees only its own patient', r.rows.length === 1 && r.rows[0].full_name === 'Ravi B');
  });

  await asTenant(app, null, async () => {
    const r = await app.query('SELECT * FROM patient');
    ok('no context => zero rows (deny by default)', r.rows.length === 0);
  });

  // WITH CHECK: tenant A must not be able to write a row tagged as tenant B.
  await asTenant(app, A, async () => {
    let blocked = false;
    try { await app.query(`INSERT INTO patient (tenant_id,full_name) VALUES ($1,'spoof')`, [B]); }
    catch { blocked = true; }
    ok('WITH CHECK blocks cross-tenant insert', blocked);
  });

  // Audit immutability.
  await asTenant(app, A, async () => {
    let blocked = false;
    try { await app.query(`UPDATE audit_log SET action='tamper'`); }
    catch { blocked = true; }
    ok('audit_log UPDATE is blocked (append-only)', blocked);
  });

  await app.end(); await admin.end();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
