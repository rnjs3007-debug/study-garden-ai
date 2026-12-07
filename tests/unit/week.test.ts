import { expect, test } from "vitest";
import { addDays, dayLabel, weekOf, weekTitle } from "../../src/lib/week";

test("week starts on Monday and contains the chosen date", () => {
  expect(weekOf("2026-11-12")).toEqual(["2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"]);
  expect(weekOf("2026-11-15")[0]).toBe("2026-11-09");
  expect(weekOf("2026-11-09")[6]).toBe("2026-11-15");
});

test("handles month, year and leap-day boundaries", () => {
  expect(weekOf("2027-01-01")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  expect(weekTitle(weekOf("2027-01-01"))).toBe("12월 28일 ~ 1월 3일");
  expect(weekTitle(weekOf("2026-11-12"))).toBe("11월 9일 ~ 15일");
});

test("Korean weekday labels", () => {
  expect(dayLabel("2026-11-12")).toEqual({ weekday: "목", day: 12, month: 11 });
  expect(dayLabel("2026-11-15").weekday).toBe("일");
});
