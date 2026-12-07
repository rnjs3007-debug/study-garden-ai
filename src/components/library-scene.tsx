const bookColors = ["#788777", "#c9aa7f", "#ad7460", "#7f9698", "#d8c8aa", "#8f8074"];

function Bookshelf({ x }: { x: number }) {
  return <g transform={`translate(${x} 46)`}>
    <rect width="230" height="160" rx="5" fill="#876c51" />
    {[0, 1, 2].map(row => <g key={row} transform={`translate(12 ${12 + row * 47})`}>
      <rect width="206" height="40" fill="#655e4c" />
      {Array.from({ length: 17 }, (_, i) => <g key={i} transform={`translate(${i * 12 + 2} ${5 + (i * 7 + row * 3) % 11})`}>
        <rect width="9" height={35 - (i * 7 + row * 3) % 11} rx="1" fill={bookColors[(i + row * 2) % bookColors.length]} />
        <path d="M2 6h5" stroke="#f3e8d3" strokeWidth="1" opacity=".6" />
      </g>)}
      <rect y="40" width="206" height="5" fill="#bb956b" />
    </g>)}
  </g>;
}

// Stable shuffled seats keep the scene irregular without jumping on timer ticks.
const selfSeat = 22;
const seatOrder = Array.from({ length: 40 }, (_, i) => i).filter(i => i !== selfSeat);
let seed = 7291;
for (let i = seatOrder.length - 1; i > 0; i--) {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const j = seed % (i + 1);
  [seatOrder[i], seatOrder[j]] = [seatOrder[j], seatOrder[i]];
}
function seatPose(index: number, seat: number) {
  return { x: seat * 86 + 40 + ((index * 13 + 3) % 15 - 7), y: (index * 7) % 9 - 4, tilt: (index * 11) % 7 - 3 };
}
/** My marker is local-only; other readers have no exposed identity or exact location. */
export function LibraryScene({ realCount, friendCount, selfIncluded = false }: { realCount: number; friendCount: number; selfIncluded?: boolean }) {
  const others = Math.min(39, Math.max(0, realCount - (selfIncluded ? 1 : 0)));
  const occupiedOthers = Math.min(39, others + friendCount);
  return <figure className="library-scene">
    <svg viewBox="0 0 1000 800" role="img" aria-label={`책장과 나무 책상이 있는 조용한 도서관. 실제 익명 참여 ${realCount}명. 나 표식은 내 자리이며 장식 캐릭터가 함께 있는 40자리 풍경.`}>
      <defs>
        <linearGradient id="library-wall" x2="0" y2="1"><stop stopColor="#ece5d6"/><stop offset="1" stopColor="#f5efdf"/></linearGradient>
        <linearGradient id="library-floor" x2="0" y2="1"><stop stopColor="#d6b995"/><stop offset="1" stopColor="#efe0c5"/></linearGradient>
        <linearGradient id="library-window" x2="0" y2="1"><stop stopColor="#c4d7cc"/><stop offset="1" stopColor="#edf0dc"/></linearGradient>
        <clipPath id="library-window-clip"><path d="M378 193V99a122 122 0 0 1 244 0v94z"/></clipPath>
        <radialGradient id="library-light"><stop stopColor="#fff3bd" stopOpacity=".65"/><stop offset="1" stopColor="#fff3bd" stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="1000" height="800" rx="22" fill="url(#library-wall)"/>
      <path d="M0 218h1000v582H0z" fill="url(#library-floor)"/>
      <path d="M0 218h1000" stroke="#b79b77" strokeWidth="10"/>
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${100 + i * 100} 223L${-180 + i * 170} 800`} stroke="#c5a784" opacity=".3"/>)}
      {[290, 390, 510, 650, 790].map(y => <path key={y} d={`M0 ${y}h1000`} stroke="#c5a784" opacity=".25"/>)}
      <Bookshelf x={58}/><Bookshelf x={712}/>
      <path d="M366 201V99a134 134 0 0 1 268 0v102z" fill="#b49b76"/>
      <path d="M378 193V99a122 122 0 0 1 244 0v94z" fill="url(#library-window)"/>
      <g clipPath="url(#library-window-clip)" aria-hidden="true">
        <g className="lib-cloud"><ellipse cx="420" cy="60" rx="26" ry="9" fill="#fbfbf3" opacity=".9"/><ellipse cx="438" cy="54" rx="16" ry="8" fill="#fbfbf3" opacity=".9"/></g>
        <g className="lib-cloud lib-cloud-slow"><ellipse cx="560" cy="90" rx="20" ry="7" fill="#fbfbf3" opacity=".8"/><ellipse cx="572" cy="85" rx="12" ry="6" fill="#fbfbf3" opacity=".8"/></g>
      </g>
      <path d="M381 173q51-100 88-32 45-94 91-18 32-43 59 3v67H381z" fill="#a5b99a" opacity=".7"/>
      <path d="M500 0v196m-122-80h244" stroke="#f5ebd7" strokeWidth="9"/>
      <rect x="355" y="194" width="290" height="13" rx="4" fill="#bda07b"/>
      <path d="M396 214l60 26h212l-50-26" fill="#fff5ca" opacity=".3"/>
      {[330, 670].map(x => <g key={x}>
        <ellipse className="lib-glow" cx={x} cy="260" rx="200" ry="110" fill="url(#library-light)"/>
        <path d={`M${x} 0v44`} stroke="#7c7560" strokeWidth="3"/>
        <path d={`M${x - 35} 71q5-31 35-31t35 31z`} fill="#697b66"/>
        <ellipse cx={x} cy="72" rx="35" ry="6" fill="#f3dba0"/>
      </g>)}
      <g aria-hidden="true">{[[420, 230, 0], [470, 250, -3], [520, 236, -6], [575, 255, -2], [445, 262, -8], [600, 232, -5]].map(([x, y, delay]) => <circle key={x} className="lib-mote" cx={x} cy={y} r="2.2" fill="#fff6d0" style={{ animationDelay: `${delay}s` }}/>)}</g>
      <rect x="458" y="217" width="84" height="23" rx="4" fill="#677a65"/>
      <text x="500" y="233" textAnchor="middle" fill="#fcf5df" fontSize="12" letterSpacing="3">LIBRARY</text>
      {/* Ten communal desks, four seats each. A permutation spreads readers naturally. */}
      {Array.from({ length: 10 }, (_, table) => {
        const x = table % 2 === 0 ? 77 : 563;
        const y = 278 + Math.floor(table / 2) * 96;
        return <g key={table} transform={`translate(${x} ${y})`}>
          <ellipse cx="180" cy="91" rx="193" ry="13" fill="#8b7357" opacity=".12"/>
          {[0, 1, 2, 3].map(seat => {
            const index = table * 4 + seat;
            const mine = index === selfSeat;
            const rank = mine ? 40 : seatOrder.indexOf(index);
            const pose = seatPose(index, seat);
            const real = !mine && rank < others;
            const occupied = mine || rank < occupiedOthers;
            const shirt = ["#9eb594", "#d5a496", "#9bbcc5", "#ddc487", "#bcb0d0"][rank % 5];
            const hair = ["#665347", "#92715a", "#545a49", "#b58c65"][rank % 4];
            return <g key={seat} data-self={mine ? "true" : undefined} transform={`translate(${pose.x} ${pose.y}) rotate(${pose.tilt})`}>
              <title>{mine ? "나 · 내 화면에만 표시되는 자리" : real ? "실제 익명 참여자" : occupied ? "장식 캐릭터" : "빈 자리"}</title>
              {mine && <><ellipse cy="18" rx="34" ry="42" fill="#fff6c7" stroke="#3f7057" strokeWidth="3"/><g transform={`rotate(${-pose.tilt})`}><rect x="-35" y="-65" width="70" height="33" rx="16" fill="#315c46"/><path d="M-7-33l7 9 7-9" fill="#315c46"/><text x="0" y="-41" textAnchor="middle" fill="white" fontSize="25" fontWeight="700">나</text></g></>}
              <rect x="-22" y="19" width="44" height="49" rx="12" fill="#6e8069"/>
              <path d="M-16 61v20m32-20v20" stroke="#806b52" strokeWidth="5"/>
              {occupied && <g className={mine ? "lib-reader lib-reader-me" : "lib-reader"} style={{ animationDelay: `${-((index * 7) % 23) / 5}s`, animationDuration: `${4 + (index % 5) * 0.6}s` }}>
                <rect x="-21" y="27" width="42" height="28" rx="15" fill={shirt}/>
                <path d="M-8 30q8 9 16 0" stroke="#fff5e7" strokeWidth="4" fill="none" strokeLinecap="round"/>
                <ellipse cy="5" rx="25" ry="25" fill={hair}/>
                {rank % 4 === 1 && <><circle cx="-21" cy="-13" r="9" fill={hair}/><circle cx="21" cy="-13" r="9" fill={hair}/></>}
                <circle cx="-23" cy="11" r="5" fill="#f4d8bc"/><circle cx="23" cy="11" r="5" fill="#f4d8bc"/>
                <ellipse cy="10" rx="23" ry="21" fill="#f9e2c8"/>
                <path d={[
                  "M-24 5q-3-28 24-26 28 0 25 27L14-3Q8 4 3-2q-6 9-12 3l-5 5-2-8z",
                  "M-24 5q-3-27 24-26 27 0 25 27l-10-8-2 5H5L3-3-1 3h-9l-4-6-3 8z",
                  "M-24 5q-3-27 24-26 27 0 25 27L16-5Q4 9-12 4l3-6-15 7",
                  "M-24 6q-6-21 9-23 7-12 18-5 17-5 21 9 7 7 0 20l-9-11q-1 11-10 5Q-2 9-8 1q-8 9-16 5",
                ][rank % 4]} fill={hair}/>
                <ellipse cx="-14" cy="18" rx="5" ry="3" fill="#eaa59b" opacity=".65"/>
                <ellipse cx="14" cy="18" rx="5" ry="3" fill="#eaa59b" opacity=".65"/>
                {rank % 3 === 1 ? <path d="M-11 12q3-4 6 0m10 0q3-4 6 0" stroke="#5b4c41" strokeWidth="2.2" fill="none" strokeLinecap="round"/> : <>
                  <ellipse cx="-8" cy="12" rx="2.4" ry="3" fill="#5b4c41"/><ellipse cx="8" cy="12" rx="2.4" ry="3" fill="#5b4c41"/>
                  <circle cx="-8.7" cy="11" r=".8" fill="#fff"/><circle cx="7.3" cy="11" r=".8" fill="#fff"/>
                </>}
                <path d="M-3 21q3 4 6 0" stroke="#b57968" strokeWidth="1.6" fill="none" strokeLinecap="round"/>
                {rank % 4 === 2 && <path d="M15 0l5 3" stroke="#e7c571" strokeWidth="3.5" strokeLinecap="round"/>}
              </g>}
            </g>;
          })}
          <path d="M10 70v20m330-20v20" stroke="#8e7353" strokeWidth="8"/>
          <rect x="-7" y="47" width="370" height="29" rx="6" fill="#b28c61"/>
          <rect x="-7" y="43" width="370" height="25" rx="6" fill="#ddbd8d"/>
          <path d="M3 62h350" stroke="#ecd1a5" strokeWidth="2"/>
          {[0, 1, 2, 3].map(seat => {
            const index = table * 4 + seat;
            const mine = index === selfSeat;
            const rank = mine ? 40 : seatOrder.indexOf(index);
            const pose = seatPose(index, seat);
            if (!mine && rank >= occupiedOthers) return null;
            return <g key={seat} transform={`translate(${pose.x} ${49 + pose.y}) rotate(${pose.tilt})`}>
              <path d="M-18-6q9-3 18 1 9-4 18-1l3 16q-12-3-21 0-9-3-21 0z" fill="#fff9e8"/>
              <path d="M0-5v15m-14-10h9m10 0h9m-28 4h9m10 0h9" stroke="#c9c4ae" strokeWidth="1"/>
              {index % 3 === 0 && <path className="lib-page" style={{ animationDelay: `${-((index * 11) % 17)}s` }} d="M0-5q9-3 18 1l3 14q-12-3-21 0z" fill="#fffdf4" stroke="#e4dcc4" strokeWidth=".8"/>}
              <path d="M-22-7l5 9m39-9-5 9" stroke="#f9e2c8" strokeWidth="9" strokeLinecap="round"/>
              <circle cx="0" cy="29" r="3" fill={mine || rank < others ? "#416b55" : "#b4956d"}/>
            </g>;
          })}
        </g>;
      })}
      {[30, 970].map(x => <g key={x} transform={`translate(${x} 234)`}>
        <path d="M-15 0h30l-5 29h-20z" fill="#b27e60"/>
        <path className="lib-plant" d="M0 1v-46m0 29q-35 0-20-30Q1-40 0-16m0-9q29-4 22-30Q0-49 0-25" fill="#738e69" stroke="#738e69" strokeWidth="3"/>
      </g>)}
    </svg>
  </figure>;
}
