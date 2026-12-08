import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BED_SLOTS, bedPlan, FLOWER_COLORS, flowerLook, FLOWERS_PER_BED, HILL_HEIGHT, HILL_WIDTH } from "../../src/lib/garden-beds";
import { growth } from "../../src/lib/garden";
import { GardenHills } from "../../src/components/garden-hills";

describe("언덕 화단 배치", () => {
  it("화단 하나는 15자리이고 자리끼리 겹치지 않으며 그림 안에 있다", () => {
    expect(FLOWERS_PER_BED).toBe(15);
    expect(BED_SLOTS).toHaveLength(15);
    for (const [i, a] of BED_SLOTS.entries()) {
      expect(a.x).toBeGreaterThan(0); expect(a.x).toBeLessThan(HILL_WIDTH);
      expect(a.y).toBeGreaterThan(0); expect(a.y).toBeLessThan(HILL_HEIGHT);
      for (const b of BED_SLOTS.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(12);
    }
  });
  it("꽃 수를 15송이씩 나누고, 새싹은 지금 화단의 다음 자리에 온다", () => {
    expect(bedPlan(0)).toMatchObject({ activeBed: 0, inActiveBed: 0, sproutSlot: 0 });
    expect(bedPlan(0).beds).toEqual([{ index: 0, flowers: 0, active: true }]);
    expect(bedPlan(14)).toMatchObject({ activeBed: 0, inActiveBed: 14, sproutSlot: 14 });
    expect(bedPlan(15)).toMatchObject({ activeBed: 1, inActiveBed: 0, sproutSlot: 0 });
    expect(bedPlan(15).beds).toEqual([{ index: 0, flowers: 15, active: false }, { index: 1, flowers: 0, active: true }]);
    expect(bedPlan(16)).toMatchObject({ activeBed: 1, inActiveBed: 1 });
    expect(bedPlan(30)).toMatchObject({ activeBed: 2, inActiveBed: 0 });
    const many = bedPlan(600);
    expect(many.activeBed).toBe(40);
    expect(many.beds).toHaveLength(41);
    expect(many.beds.reduce((sum, bed) => sum + bed.flowers, 0)).toBe(600);
  });
  it("이상한 값은 0송이로 다룬다", () => {
    for (const value of [-3, Number.NaN, Number.POSITIVE_INFINITY]) expect(bedPlan(value).flowers).toBe(0);
    expect(bedPlan(7.9).flowers).toBe(7);
  });
  it("꽃 수 규칙(growth)은 그대로이고 화단 배치는 그 꽃 수만 쓴다", () => {
    expect(growth(7199).flowers).toBe(0);
    expect(growth(7200).flowers).toBe(1);
    expect(bedPlan(growth(15 * 7200).flowers)).toMatchObject({ activeBed: 1, inActiveBed: 0 });
  });
});

describe("꽃 모양", () => {
  it("같은 번호의 꽃은 항상 같은 모습이다", () => {
    for (const index of [0, 1, 14, 15, 599]) expect(flowerLook(index)).toEqual(flowerLook(index));
  });
  it("색·꽃잎 모양·크기만 조금씩 다르고 정해진 범위 안에 있다", () => {
    const looks = Array.from({ length: 600 }, (_, i) => flowerLook(i));
    for (const look of looks) {
      expect(FLOWER_COLORS).toContain(look.color);
      expect(look.scale).toBeGreaterThanOrEqual(0.88); expect(look.scale).toBeLessThanOrEqual(1.12 + 1e-9);
    }
    expect(new Set(looks.map(look => look.color)).size).toBe(FLOWER_COLORS.length);
    expect(new Set(looks.map(look => look.pointed)).size).toBe(2);
    expect(new Set(looks.slice(0, 15).map(look => `${look.color}${look.pointed}`)).size).toBeGreaterThan(5);
  });
});

describe("언덕 화단 그림", () => {
  const render = (flowers: number, stage = 1) => renderToStaticMarkup(createElement(GardenHills, { flowers, stage }));
  it("숫자 요약 없이 꽃을 모두 그리고, 잠긴 다음 화단과 텃밭 자리를 둔다", () => {
    const html = render(23, 2);
    expect(html).not.toMatch(/\+\d/);
    expect(html.match(/data-sprout="2"/g)).toHaveLength(1);
    expect(html.match(/<circle cy="-27"/g)).toHaveLength(23);
    expect(html).toContain("화단 1 · 15/15송이");
    expect(html).toContain("화단 2 · 8/15송이");
    expect(html).toContain("화단 3 · 15송이를 채우면 열려요");
    expect(html).toContain("hills-plot");
    expect(html).toContain("나의 꽃 언덕: 꽃 23송이");
    expect(html.match(/data-active-bed/g)).toHaveLength(1);
  });
  it("꽃이 없어도 첫 화단에 씨앗을 보여 준다", () => {
    const html = render(0, 0);
    expect(html.match(/data-sprout="0"/g)).toHaveLength(1);
    expect(html).toContain("화단 1 · 0/15송이");
    expect(html).toContain("화단 2 · 15송이를 채우면 열려요");
  });
  it("움직임은 지금 화단의 꽃과 새싹에만 준다", () => {
    const html = render(600, 3);
    // 처음에는 지금 화단(0송이)과 바로 앞 화단(15송이)만 꽃까지 그린다. 나머지 39개 화단은 빈 언덕.
    expect(html.match(/<circle cy="-27"/g)).toHaveLength(15);
    expect(html.match(/data-bed=/g)).toHaveLength(41);
    expect(html).toContain("나의 꽃 언덕: 꽃 600송이");
    // 지금 화단(41번째)은 꽃 0송이 + 새싹 1개만 움직인다.
    expect(html.match(/class="hill-live"/g)).toHaveLength(1);
    expect(render(23).match(/class="hill-live"/g)).toHaveLength(8 + 1);
  });
});
