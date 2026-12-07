import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
const sql = readFileSync(new URL("../../supabase/migrations/202611040002_homework.sql", import.meta.url), "utf8");
test("교사별 쿼터 잠금은 코드/연결 행 잠금 이전에 취득", () => {
  for (const [name, next] of [["homework_request_link", "homework_link_action"], ["homework_assign", "homework_progress"]]) {
    const body = sql.slice(sql.indexOf(`create function public.${name}(`), sql.indexOf(`create function public.${next}(`));
    expect(body).toContain("pg_advisory_xact_lock(hashtextextended(auth.uid()::text,722))");
    expect(body.indexOf("pg_advisory_xact_lock")).toBeLessThan(body.indexOf("for update"));
    expect(body.indexOf("pg_advisory_xact_lock")).toBeLessThan(body.indexOf("select count(*)"));
  }
});
