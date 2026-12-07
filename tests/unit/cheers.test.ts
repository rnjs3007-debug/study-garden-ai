import { expect, test } from "vitest";
import { CHEERS, CHEER_INTERVAL_SECONDS, cheerFor } from "../../src/lib/cheers";
import { focusSeconds, MAX_FOCUS_SECONDS, type FocusSession } from "../../src/lib/garden";

const all = [...CHEERS.start, ...CHEERS.middle, ...CHEERS.long];

test("36 distinct short cheers without duplicates", () => {
  expect(all).toHaveLength(36);
  expect(new Set(all).size).toBe(36);
  for (const line of all) expect(line.length).toBeLessThanOrEqual(40);
});

test("shows a start cheer immediately and changes every 30 focus minutes", () => {
  const id = "4f2a6c1e-0000-4000-8000-000000000001";
  expect(CHEERS.start).toContain(cheerFor(id, 0));
  expect(cheerFor(id, CHEER_INTERVAL_SECONDS - 1)).toBe(cheerFor(id, 0));
  expect(CHEERS.middle).toContain(cheerFor(id, CHEER_INTERVAL_SECONDS));
  expect(cheerFor(id, CHEER_INTERVAL_SECONDS)).not.toBe(cheerFor(id, 2 * CHEER_INTERVAL_SECONDS));
  expect(CHEERS.long).toContain(cheerFor(id, 4 * CHEER_INTERVAL_SECONDS));
});

test("never repeats within one session up to the 4 hour cap", () => {
  for (const id of ["a", "b", "session-123", "4f2a6c1e-0000-4000-8000-000000000099"]) {
    const seen = new Set<string>();
    for (let s = 0; s <= MAX_FOCUS_SECONDS; s += CHEER_INTERVAL_SECONDS) seen.add(cheerFor(id, s));
    expect(seen.size).toBe(MAX_FOCUS_SECONDS / CHEER_INTERVAL_SECONDS + 1);
  }
});

test("paused session keeps the same cheer while wall clock moves", () => {
  const paused: FocusSession = { id: "p", plan_id: null, status: "paused", elapsed_seconds: 1799, running_since: null, started_at: "2026-11-12T00:00:00Z", ended_at: null };
  const before = cheerFor(paused.id, focusSeconds(paused, Date.parse("2026-11-12T00:30:00Z")));
  const later = cheerFor(paused.id, focusSeconds(paused, Date.parse("2026-11-12T03:00:00Z")));
  expect(later).toBe(before);
});
