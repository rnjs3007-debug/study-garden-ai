// 정원 식물: 30분마다 한 단계(씨앗→새싹→잎→꽃봉오리), 2시간이면 꽃이 피어 꽃밭에 모인다.
// 움직임은 CSS로만 하며 '동작 줄이기' 설정에서는 멈춘다(garden.css).
const TITLES = ["씨앗을 심었어요", "새싹이 올라왔어요", "잎이 무성해졌어요", "꽃봉오리가 맺혔어요"];
const PETALS = ["#e7be84", "#e9a9a0", "#c9b6dd", "#f0d389", "#a9c8d8", "#f2b8c6"];
const BED_LIMIT = 12;

export function plantTitle(stage: number, flowers: number) {
  return stage === 0 && flowers > 0 ? "새 씨앗이 자라기 시작했어요" : TITLES[stage];
}

export function PlantArt({ stage, level }: { stage: number; level: number }) {
  const top = [0, 104, 82, 62][stage];
  return <svg key={level} className="garden-plant-art" viewBox="0 0 260 220" role="img" aria-label={`나의 식물: ${TITLES[stage]}`}>
    <ellipse cx="130" cy="197" rx="90" ry="12" fill="#dce6d2" />
    <g className={stage === 0 ? "plant-seed" : "plant-sway"}>
      {stage === 0 ? <><ellipse cx="130" cy="144" rx="16" ry="6" fill="#9a7656" /><ellipse cx="130" cy="139" rx="8" ry="6" fill="#ebd9a9" /><path d="M131 134q4-7 9-6" stroke="#8fae78" strokeWidth="3" fill="none" strokeLinecap="round" /></> : <>
        <path d={`M130 148Q121 ${(148 + top) / 2} 132 ${top}`} fill="none" stroke="#597a4f" strokeWidth="7" strokeLinecap="round" />
        <path className="plant-leaf" d="M128 128Q90 126 92 98Q122 98 128 128" fill="#8da76d" />
        <path className="plant-leaf plant-leaf-right" d="M130 120Q166 118 172 88Q140 88 130 120" fill="#527d58" />
        {stage >= 2 && <path className="plant-leaf" d="M130 100Q100 88 108 64Q136 68 130 100" fill="#a6bd83" />}
        {stage >= 3 && <g className="plant-bud"><path d={`M132 ${top + 4}q-13-6-9-20q7 4 9 10q2-6 9-10q4 14-9 20z`} fill="#e7be84" /><path d={`M126 ${top + 2}q6 6 12 0`} stroke="#6f9468" strokeWidth="3" fill="none" strokeLinecap="round" /></g>}
      </>}
    </g>
    <path d="M89 148h82l-13 48h-56z" fill="#c58d6a" />
    <ellipse cx="130" cy="148" rx="42" ry="10" fill="#805d42" />
  </svg>;
}

export function FlowerBed({ flowers }: { flowers: number }) {
  if (flowers <= 0) return <p className="garden-bed-empty">2시간을 채우면 첫 꽃이 꽃밭에 피어요.</p>;
  const shown = Math.min(flowers, BED_LIMIT);
  return <div className="garden-bed" role="img" aria-label={`꽃밭에 꽃 ${flowers}송이`}>
    <svg viewBox={`0 0 ${shown * 34 + 6} 56`} aria-hidden="true">
      <path d={`M0 50h${shown * 34 + 6}`} stroke="#b9c9a6" strokeWidth="6" strokeLinecap="round" />
      {Array.from({ length: shown }, (_, index) => <g key={index} transform={`translate(${index * 34 + 20} 0)`}>
        <g className={`bed-flower${index === shown - 1 ? " bed-flower-new" : ""}`} style={{ animationDelay: `${(index % 5) * -0.9}s` }}>
          <path d="M0 48V22" stroke="#6f9468" strokeWidth="3" strokeLinecap="round" />
          <path d="M0 38q-9-2-10-9 8-1 10 9" fill="#8da76d" />
          {[0, 72, 144, 216, 288].map(angle => <ellipse key={angle} cx="0" cy="-7" rx="5.5" ry="8" transform={`translate(0 18) rotate(${angle})`} fill={PETALS[index % PETALS.length]} />)}
          <circle cx="0" cy="18" r="4.5" fill="#f8e7a0" />
        </g>
      </g>)}
    </svg>
    {flowers > BED_LIMIT && <span>+{flowers - BED_LIMIT}</span>}
  </div>;
}
