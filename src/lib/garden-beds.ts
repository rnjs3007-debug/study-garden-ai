// 정원 언덕 화단: 꽃 수(growth().flowers)를 화단 15자리씩 나누고, 꽃마다 모양을 정한다.
// 꽃 수 계산 규칙은 garden.ts의 growth() 그대로다. 여기서는 화면 배치만 정한다(2026-12-08 사용자 승인).
export const FLOWERS_PER_BED = 15;

// 언덕 한 개의 그림 크기(SVG viewBox 단위).
export const HILL_WIDTH = 300;
export const HILL_HEIGHT = 230;
export const HILL_GROUND = 208; // 언덕 밑선(땅 띠의 윗선)
export const HILL_TOP = 62; // 언덕 꼭대기 높이

export function hillY(x: number) {
  const t = (x - HILL_WIDTH / 2) / (HILL_WIDTH / 2);
  return HILL_TOP + (HILL_GROUND - HILL_TOP) * t * t;
}

export type Slot = { x: number; y: number; scale: number };
// 화단 15자리: 뒤 4 · 가운데 5 · 앞 6. 뒤쪽일수록 작게 그려 멀리 있는 것처럼 보이게 한다.
const ROWS = [{ count: 4, drop: 10, scale: 0.78, span: 0.44 }, { count: 5, drop: 34, scale: 0.9, span: 0.62 }, { count: 6, drop: 60, scale: 1.02, span: 0.8 }];
export const BED_SLOTS: readonly Slot[] = ROWS.flatMap((row) => Array.from({ length: row.count }, (_, k) => {
  const x = HILL_WIDTH / 2 + (k - (row.count - 1) / 2) * (HILL_WIDTH * row.span / row.count) + ((k * 7) % 5 - 2) * 1.5;
  return { x: Math.round(x * 10) / 10, y: Math.round(Math.min(hillY(x) + row.drop, HILL_HEIGHT - 30) * 10) / 10, scale: row.scale };
}));

export type BedPlan = { flowers: number; activeBed: number; inActiveBed: number; sproutSlot: number; beds: { index: number; flowers: number; active: boolean }[] };
// 다 찬 화단들 + 지금 채우는 화단(자라는 새싹 자리 포함). 잠긴 다음 화단은 화면이 따로 그린다.
// 15의 배수가 되면 새 화단이 열리고 새싹은 그 화단의 첫 자리에 온다.
export function bedPlan(flowers: number): BedPlan {
  const safe = Math.max(0, Math.floor(Number.isFinite(flowers) ? flowers : 0));
  const activeBed = Math.floor(safe / FLOWERS_PER_BED);
  const inActiveBed = safe - activeBed * FLOWERS_PER_BED;
  const beds = Array.from({ length: activeBed + 1 }, (_, index) => ({ index, flowers: index < activeBed ? FLOWERS_PER_BED : inActiveBed, active: index === activeBed }));
  return { flowers: safe, activeBed, inActiveBed, sproutSlot: inActiveBed, beds };
}

export const FLOWER_COLORS = ["#f2a7b8", "#ee9f95", "#f0cf7a", "#bfa8dd", "#9fc3dc", "#f5bd8f", "#e79cc0", "#f7e1a0"] as const;
export type FlowerLook = { color: string; pointed: boolean; scale: number };
// n번째 꽃의 모습은 번호만으로 정해진다(무작위 값 없음): 새로고침·다른 기기에서도 같다.
export function flowerLook(index: number): FlowerLook {
  let x = Math.imul(Math.max(0, Math.floor(index)) + 1, 2654435761) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0;
  x = Math.imul(x, 2246822519) >>> 0;
  x = (x ^ (x >>> 13)) >>> 0;
  return { color: FLOWER_COLORS[x % FLOWER_COLORS.length], pointed: ((x >>> 4) & 1) === 1, scale: 0.88 + ((x >>> 8) % 7) * 0.04 };
}
