import { describe, expect, it } from "vitest";
import { breathPhase, pickRestCard, REST_CARDS, REST_CATEGORIES } from "../../src/lib/rest-cards";

describe("응원 카드", () => {
  it("승인된 24개, 상황별로 나뉨", () => {
    expect(Object.values(REST_CARDS).flat()).toHaveLength(24);
    expect(REST_CATEGORIES.map(item => item.key)).toEqual(["friend", "exam", "compare", "tired", "today"]);
  });
  it("고른 상황 안에서만 뽑는다", () => {
    for (let i = 0; i < 30; i++) expect(pickRestCard("exam", null).category).toBe("exam");
  });
  it("바로 앞 카드는 다시 나오지 않는다", () => {
    const first = REST_CARDS.friend[0];
    for (let i = 0; i < 30; i++) expect(pickRestCard("friend", first).text).not.toBe(first);
    expect(pickRestCard("all", null, () => 0.9999).text).toBeTruthy();
  });
  it("학생 상태를 판단하는 표현이나 실존 인물 표기가 없다", () => {
    for (const text of Object.values(REST_CARDS).flat()) expect(text).not.toMatch(/우울|불안장애|진단|증상|님이|씨가/);
  });
});

describe("1분 숨 고르기", () => {
  it("들숨 4초, 날숨 6초를 6번 반복해 60초", () => {
    expect(breathPhase(0)).toMatchObject({ inhale: true, secondsLeftInPhase: 4, remaining: 60, round: 1, done: false });
    expect(breathPhase(4000)).toMatchObject({ inhale: false, secondsLeftInPhase: 6 });
    expect(breathPhase(10000)).toMatchObject({ inhale: true, round: 2 });
    expect(breathPhase(59900)).toMatchObject({ done: false, round: 6 });
    expect(breathPhase(60000)).toMatchObject({ done: true, remaining: 0 });
    expect(breathPhase(-500)).toMatchObject({ inhale: true, remaining: 60 });
  });
});
