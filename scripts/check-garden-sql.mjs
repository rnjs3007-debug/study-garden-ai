// Local PostgreSQL WASM validation only; no credentials, network or real Auth.
// npm install --prefix artifacts/sql-validation --no-audit --no-fund --package-lock=false @electric-sql/pglite@0.5.15
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(pathToFileURL(resolve("artifacts/sql-validation/node_modules/@electric-sql/pglite/dist/index.js")).href);
const db = await PGlite.create();
const results = [];
try {
  await db.exec(`create role anon; create role authenticated; create role supabase_auth_admin;
    create schema auth;
    create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, aud text, role text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth, public to anon,authenticated,supabase_auth_admin;
    grant execute on function auth.uid() to anon,authenticated,supabase_auth_admin;`);
  // Platform-specific automatic-RLS event trigger migration002 is deliberately not simulated.
  for (const file of ["202611030001_student_pilot.sql", "202611030003_private_support.sql", "202611030004_signup_allowlist.sql", "202611030005_signup_allowance_email_change.sql", "202611040001_garden.sql", "202611040002_homework.sql", "202611040003_plan_focus_totals.sql"]) {
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
    results.push({ file, passed: true });
  }
  // Retain the legacy code-flow regression against the schema version it tests.
  await db.exec(await readFile("tests/integration/homework-rls-smoke.sql", "utf8"));
  results.push({ file: "tests/integration/homework-rls-smoke.sql", schema: "before email migration", passed: true });
  await db.exec(await readFile("supabase/migrations/202611040004_homework_email.sql", "utf8"));
  results.push({ file: "202611040004_homework_email.sql", passed: true });
  for (const file of ["202611120001_plan_notebook.sql", "202611120002_teacher_today.sql", "202611130001_plan_spent_minutes.sql", "202612080001_teacher_day.sql", "202612080002_keep_connected_date.sql"]) {
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
    results.push({ file, passed: true });
  }
  for (const file of process.argv.slice(2).length ? process.argv.slice(2) : ["tests/integration/garden-rls.sql", "tests/integration/homework-email.sql", "tests/integration/plan-focus-totals.sql", "tests/integration/notebook-teacher-today.sql", "tests/integration/plan-spent-minutes.sql", "tests/integration/teacher-day.sql", "tests/integration/connected-date.sql"]) {
    const output = await db.exec(await readFile(file, "utf8"));
    results.push({ file, passed: true, assertions: output.flatMap(result => result.rows ?? []).filter(row => Object.values(row).some(value => typeof value === "string" && value.startsWith("PASS"))) });
  }
  const remaining = await db.query("select count(*)::int as fixtures from auth.users");
  if (remaining.rows[0].fixtures !== 0) throw new Error("Synthetic fixture rollback failed");
  results.push({ rollbackFixtures: 0, passed: true });
} catch (error) {
  results.push({ passed: false, message: error instanceof Error ? error.message : "SQL check failed" });
  process.exitCode = 1;
} finally {
  await db.close();
  await mkdir("artifacts/sql-validation", { recursive: true });
  await writeFile("artifacts/sql-validation/result.json", JSON.stringify({ engine: "PGlite 0.5.15", limitations: "Synthetic auth.uid and SQL roles only. Not remote Supabase/Auth/JWT or concurrent connections.", results }, null, 2));
  console.log(JSON.stringify(results, null, 2));
}
