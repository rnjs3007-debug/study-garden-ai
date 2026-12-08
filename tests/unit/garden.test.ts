import { describe, expect, it } from "vitest";
import { focusSeconds, formatFocus, growth, shouldAutoSave, type FocusSession } from "../../src/lib/garden";
const session: FocusSession = { id: "test", plan_id: null, status: "running", elapsed_seconds: 120, running_since: "2026-11-04T00:00:00Z", started_at: "2026-11-04T00:00:00Z", ended_at: null };
describe("focus display follows persisted timestamp, not tick count", () => {
 it("restores after refresh and adds only running duration", () => expect(focusSeconds(session, Date.parse("2026-11-04T00:03:00Z"))).toBe(300));
 it("does not accumulate while paused", () => expect(focusSeconds({ ...session, status: "paused", running_since: null }, Date.parse("2026-11-04T03:00:00Z"))).toBe(120));
 it("bounds backward clocks and long absence", () => { expect(focusSeconds(session, 0)).toBe(120); expect(focusSeconds(session, Date.parse("2026-11-05T00:00:00Z"))).toBe(14400); });
 it("starts at zero without session", () => expect(focusSeconds(null, Date.now())).toBe(0));
 it("grows every 30 focus minutes, only at full boundaries", () => { expect(growth(1799).level).toBe(0); expect(growth(1800)).toEqual({ level: 1, stage: 1, flowers: 0, progress: 0, minutesToNext: 30 }); expect(growth(2700).progress).toBe(50); });
 it("blooms after 2 hours, collects the flower, and restarts from a seed", () => { expect(growth(7199)).toMatchObject({ stage: 3, flowers: 0, minutesToNext: 1 }); expect(growth(7200)).toMatchObject({ stage: 0, flowers: 1 }); expect(growth(240 * 60)).toMatchObject({ stage: 0, flowers: 2 }); expect(growth(-5)).toMatchObject({ level: 0, stage: 0, flowers: 0 }); });
 it("formats more than one hour without wrapping", () => expect(formatFocus(14400)).toBe("04:00:00"));
 it("auto-saves only an open session that reached the 4-hour cap", () => {
  expect(shouldAutoSave(session, 14399)).toBe(false);
  expect(shouldAutoSave(session, 14400)).toBe(true);
  expect(shouldAutoSave({ ...session, status: "paused", running_since: null }, 14400)).toBe(true);
  expect(shouldAutoSave({ ...session, status: "ended", running_since: null, ended_at: "2026-11-04T04:00:00Z" }, 14400)).toBe(false);
  expect(shouldAutoSave(null, 14400)).toBe(false);
  expect(shouldAutoSave(session, focusSeconds(session, Date.parse("2026-11-05T00:00:00Z")))).toBe(true);
 });
});
