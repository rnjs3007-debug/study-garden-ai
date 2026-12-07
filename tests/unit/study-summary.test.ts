import { describe, expect, it } from "vitest";
import { summarizeStudy, type StudyItem } from "../../src/lib/study-summary";

const plan = (id: string, completed = false): StudyItem => ({ id, subject: "수학", title: "가상 계획", minutes: 20, completed });

describe("공부 계획 요약", () => {
  it("서로 다른 예상 시간 40/20/30분을 합산한다", () => {
    expect(summarizeStudy([{ ...plan("a", true), minutes: 40 }, { ...plan("b"), minutes: 20 }, { ...plan("c"), minutes: 30 }]).plannedMinutes).toBe(90);
  });
  it("계획이 없는 날에는 0%이며 NaN이 아니다", () => {
    expect(summarizeStudy([])).toEqual({ total: 0, completed: 0, percent: 0, plannedMinutes: 0 });
  });
  it("일부 완료를 반올림하고 미완료 계획도 예상 시간에 포함한다", () => {
    expect(summarizeStudy([plan("a", true), plan("b"), plan("c")])).toEqual({ total: 3, completed: 1, percent: 33, plannedMinutes: 60 });
  });
  it("모든 계획을 완료하면 100%이다", () => {
    expect(summarizeStudy([plan("a", true), plan("b", true)]).percent).toBe(100);
  });
  it("동일 ID는 마지막 상태로 한 번만 계산한다", () => {
    expect(summarizeStudy([plan("a"), plan("a", true)])).toEqual({ total: 1, completed: 1, percent: 100, plannedMinutes: 20 });
  });
  it("완료 취소가 반영된다", () => {
    expect(summarizeStudy([plan("a", true), plan("a")]).completed).toBe(0);
  });
  it("입력 배열과 항목을 변경하지 않는다", () => {
    const item = Object.freeze(plan("a"));
    const input = Object.freeze([item]);
    summarizeStudy(input);
    expect(input).toEqual([plan("a")]);
  });
});
