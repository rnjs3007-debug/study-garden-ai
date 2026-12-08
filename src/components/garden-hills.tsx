"use client";
// 정원 언덕 화단(2026-12-08 사용자 승인): 언덕 하나 = 화단 하나(15송이). 다 차면 다음 화단이 열리고,
// 그다음 화단은 잠긴 모습으로 미리 보인다. 지금 자라는 중인 꽃은 새싹으로 보여 준다. 앞쪽 텃밭 자리는 비워 둔다.
// 성능: 꽃 그림은 꽃 수·단계가 바뀔 때만 다시 그린다(memo). 처음에는 지금 화단과 바로 앞 화단만 꽃까지 그리고,
// 더 지난 화단은 빈 언덕으로 두었다가 밀어서 화면 가까이 오면 그때 꽃을 그린다(IntersectionObserver). 한 번 그린 화단은 유지한다.
// 움직임은 지금 화단의 꽃(15송이 이하)과 새싹에만 주며 '동작 줄이기' 설정이면 멈춘다(garden.css).
import { memo, useEffect, useId, useRef, useState } from "react";
import { BED_SLOTS, bedPlan, flowerLook, FLOWERS_PER_BED, HILL_GROUND, HILL_HEIGHT, HILL_TOP, HILL_WIDTH, type Slot } from "@/lib/garden-beds";

const TITLES = ["씨앗을 심었어요", "새싹이 올라왔어요", "잎이 무성해졌어요", "꽃봉오리가 맺혔어요"];
const STAGE_NAMES = ["씨앗", "새싹", "잎이 난 새싹", "꽃봉오리"];

export function plantTitle(stage: number, flowers: number) {
  return stage === 0 && flowers > 0 ? "새 씨앗이 자라기 시작했어요" : TITLES[stage] ?? TITLES[0];
}

const HILL_PATH = `M0 ${HILL_GROUND + 1}Q${HILL_WIDTH / 2} ${HILL_TOP * 2 - HILL_GROUND} ${HILL_WIDTH} ${HILL_GROUND + 1}Z`;
const PETAL_ANGLES = [0, 72, 144, 216, 288];

function Flower({ index, slot, live, ids }: { index: number; slot: Slot; live: boolean; ids: Ids }) {
  const look = flowerLook(index);
  return <g transform={`translate(${slot.x} ${slot.y}) scale(${Math.round(slot.scale * look.scale * 1.3 * 100) / 100})`}>
    <g className={live ? "hill-live" : undefined} style={live ? { animationDelay: `${-(index % 5) * 0.9}s` } : undefined}>
      <use href={`#${ids.stem}`} />
      <use href={`#${look.pointed ? ids.pointed : ids.round}`} transform="translate(0 -27)" fill={look.color} />
      <circle cy="-27" r="3.8" fill="#fbe6a2" />
    </g>
  </g>;
}

function Sprout({ slot, stage, ids }: { slot: Slot; stage: number; ids: Ids }) {
  const height = [5, 12, 17, 22][stage] ?? 5;
  return <g transform={`translate(${slot.x} ${slot.y}) scale(${Math.round(slot.scale * 1.45 * 100) / 100})`} data-sprout={stage}>
    <circle className="hill-sprout-glow" cy={-height / 2 - 2} r="17" fill={`url(#${ids.glow})`} />
    <ellipse cy="1" rx="8" ry="2.6" fill="#7d5c3f" opacity=".5" />
    <g className="hill-live">
      <path d={`M0 0V${-height}`} stroke="#5f8a5a" strokeWidth="2.6" strokeLinecap="round" />
      {stage >= 1 ? <path d={`M0 ${3 - height}q-8-1-9-8 7 0 9 8M0 ${5 - height}q8-1 9-8-7 0-9 8`} fill="#93c470" /> : <circle cy={-height} r="2.6" fill="#a6cf86" />}
      {stage >= 3 && <path d={`M0 ${-height}q-4-7 0-12q4 5 0 12`} fill="#f2a7b8" />}
    </g>
  </g>;
}

type Ids = { stem: string; round: string; pointed: string; grass: string; locked: string; glow: string };

export const GardenHills = memo(function GardenHills({ flowers, stage }: { flowers: number; stage: number }) {
  const plan = bedPlan(flowers);
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ids: Ids = { stem: `${prefix}-stem`, round: `${prefix}-round`, pointed: `${prefix}-pointed`, grass: `${prefix}-grass`, locked: `${prefix}-locked`, glow: `${prefix}-glow` };
  const strip = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(() => new Set());
  const detailed = (index: number) => index >= plan.activeBed - 1 || revealed.has(index);
  useEffect(() => {
    const box = strip.current;
    if (!box || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.filter(entry => entry.isIntersecting).map(entry => Number((entry.target as HTMLElement).dataset.bed));
      if (seen.length) setRevealed(current => seen.every(index => current.has(index)) ? current : new Set([...current, ...seen]));
    }, { root: box, rootMargin: "0px 60%" });
    box.querySelectorAll<HTMLElement>("[data-bed]").forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [plan.beds.length]);
  // 정원을 열면(그리고 새 화단이 열리면) 지금 채우는 화단이 가운데에 오게 한다.
  useEffect(() => {
    const box = strip.current;
    const active = box?.querySelector<HTMLElement>("[data-active-bed]");
    if (!box || !active) return;
    box.scrollLeft = active.offsetLeft + active.offsetWidth / 2 - box.clientWidth / 2;
  }, [plan.activeBed]);
  const total = plan.beds.length + 1;
  const label = `나의 꽃 언덕: 꽃 ${plan.flowers}송이. 지금 화단 ${plan.activeBed + 1}에 ${plan.inActiveBed}송이가 피었고 ${STAGE_NAMES[stage] ?? STAGE_NAMES[0]} 하나가 자라고 있어요. 다음 화단은 잠겨 있어요.`;
  return <div className="hills-scene" role="img" aria-label={label}>
    <svg className="hills-defs" aria-hidden="true" focusable="false"><defs>
      <g id={ids.round}>{PETAL_ANGLES.map(angle => <ellipse key={angle} cy="-7" rx="5" ry="7.4" transform={`rotate(${angle})`} />)}</g>
      <g id={ids.pointed}>{PETAL_ANGLES.map(angle => <path key={angle} d="M0 0C-5.2-4.4-4.6-11 0-15C4.6-11 5.2-4.4 0 0Z" transform={`rotate(${angle})`} />)}</g>
      <g id={ids.stem}><path d="M0 0V-24" stroke="#5f8a5a" strokeWidth="2.6" strokeLinecap="round" /><path d="M0-9q-9-1-10-9 8 0 10 9" fill="#83a967" /></g>
      <linearGradient id={ids.grass} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bcd79c" /><stop offset="1" stopColor="#8fb676" /></linearGradient>
      <linearGradient id={ids.locked} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e3e8dc" /><stop offset="1" stopColor="#d0d8c8" /></linearGradient>
      <radialGradient id={ids.glow}><stop offset="0" stopColor="#fff6c8" stopOpacity=".95" /><stop offset=".6" stopColor="#f3f0b0" stopOpacity=".45" /><stop offset="1" stopColor="#f3f0b0" stopOpacity="0" /></radialGradient>
    </defs></svg>
    <div className="hills-strip" ref={strip}>
      {plan.beds.map(bed => <div key={bed.index} className={`hill${bed.active ? " hill-active" : ""}`} data-bed={bed.index} data-active-bed={bed.active ? "" : undefined} style={{ zIndex: total - bed.index }}>
        <svg viewBox={`0 0 ${HILL_WIDTH} ${HILL_HEIGHT}`} aria-hidden="true" focusable="false">
          <rect y={HILL_GROUND} width={HILL_WIDTH} height={HILL_HEIGHT - HILL_GROUND} fill="#9cbf82" />
          <path d={HILL_PATH} fill={`url(#${ids.grass})`} />
          {bed.active && BED_SLOTS.slice(bed.flowers + 1).map((slot, k) => <circle key={k} cx={slot.x} cy={slot.y} r="2.4" fill="#6f915c" opacity=".4" />)}
          {detailed(bed.index) && Array.from({ length: bed.flowers }, (_, k) => <Flower key={k} index={bed.index * FLOWERS_PER_BED + k} slot={BED_SLOTS[k]} live={bed.active} ids={ids} />)}
          {bed.active && <Sprout slot={BED_SLOTS[plan.sproutSlot]} stage={stage} ids={ids} />}
          <text x={HILL_WIDTH / 2} y={HILL_HEIGHT - 7} textAnchor="middle" fontSize="12" fill="#5d6b58">{`화단 ${bed.index + 1} · ${bed.flowers}/${FLOWERS_PER_BED}송이`}</text>
        </svg>
      </div>)}
      <div className="hill hill-locked" style={{ zIndex: 0 }}>
        <svg viewBox={`0 0 ${HILL_WIDTH} ${HILL_HEIGHT}`} aria-hidden="true" focusable="false">
          <rect y={HILL_GROUND} width={HILL_WIDTH} height={HILL_HEIGHT - HILL_GROUND} fill="#c9d3bf" />
          <path d={HILL_PATH} fill={`url(#${ids.locked})`} />
          {BED_SLOTS.map((slot, k) => <circle key={k} cx={slot.x} cy={slot.y} r="2.4" fill="#a9b3a0" opacity=".6" />)}
          <g transform={`translate(${HILL_WIDTH / 2} ${HILL_TOP + 20})`} fill="none" stroke="#8a9484" strokeWidth="3"><rect x="-12" y="-2" width="24" height="18" rx="4" fill="#f1f3ee" /><path d="M-6.5-2v-6a6.5 6.5 0 0 1 13 0v6" /></g>
          <text x={HILL_WIDTH / 2} y={HILL_HEIGHT - 7} textAnchor="middle" fontSize="12" fill="#7f897a">{`화단 ${plan.activeBed + 2} · 15송이를 채우면 열려요`}</text>
        </svg>
      </div>
    </div>
    <div className="hills-plot" aria-hidden="true" />
  </div>;
});
