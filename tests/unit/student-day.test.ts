import { describe, expect, it } from "vitest";
import { asStudyItem, type DayTask } from "../../src/lib/student-day";
import { summarizeStudy } from "../../src/lib/study-summary";

describe("선생님 숙제를 완료율에 함께 센다", () => {
  const plan: DayTask = { kind: "plan", id: "same-id", title: "내 숙제", label: "수학", date: "2026-11-13", completed: true };
  const teacher: DayTask = { kind: "teacher", id: "same-id", title: "선생님 숙제", label: "수학 선생님", date: "2026-11-13", completed: false };
  it("같은 id라도 종류가 다르면 각각 한 항목", () => {
    expect(summarizeStudy([plan, teacher].map(asStudyItem))).toMatchObject({ total: 2, completed: 1, percent: 50 });
  });
  it("선생님 숙제는 예상 시간이 없어도 0으로 계산", () => expect(asStudyItem(teacher).minutes).toBeNull());
});
