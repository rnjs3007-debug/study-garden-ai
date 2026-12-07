// 쉼터 응원 카드(2026-11-13 사용자 승인 24개). 실존 인물 이름 없음, 학생 상태를 판단하는 표현 없음.
export const REST_CATEGORIES = [
  { key: "friend", label: "친구", title: "친구 관계가 어려울 때" },
  { key: "exam", label: "시험", title: "시험이 걱정될 때" },
  { key: "compare", label: "비교", title: "자꾸 비교하게 될 때" },
  { key: "tired", label: "지칠 때", title: "지칠 때" },
  { key: "today", label: "그냥 오늘", title: "오늘의 한마디" },
] as const;

export type RestCategory = (typeof REST_CATEGORIES)[number]["key"];

export const REST_CARDS: Record<RestCategory, readonly string[]> = {
  friend: [
    "모든 사람과 다 친하지 않아도 괜찮아요. 편한 사람 한 명이면 충분해요.",
    "서운했던 마음도 소중한 마음이에요. 천천히 정리해도 돼요.",
    "오늘 대화가 어색했다면, 내일은 인사 한마디부터 시작해봐요.",
    "혼자 있는 시간도 나를 돌보는 시간이에요.",
    "내 편이 되어주는 사람은 생각보다 가까이 있을 수 있어요.",
  ],
  exam: [
    "점수는 오늘의 한 장면일 뿐, 나 전체가 아니에요.",
    "떨린다는 건 그만큼 열심히 했다는 뜻이기도 해요.",
    "모르는 문제가 나와도 괜찮아요. 아는 것부터 차근차근 풀어요.",
    "지금까지 공부한 시간은 어디 가지 않아요.",
    "시험이 끝나면 나에게 작은 쉼을 선물해요.",
  ],
  compare: [
    "다른 사람의 속도는 그 사람의 길이에요. 나는 내 길을 걷고 있어요.",
    "어제의 나보다 조금 나아졌다면 그걸로 충분해요.",
    "남들이 보여주는 건 하루 중 가장 좋은 장면일 때가 많아요.",
    "꽃마다 피는 계절이 달라요.",
    "비교 대신 오늘 해낸 한 가지를 떠올려봐요.",
  ],
  tired: [
    "오늘은 여기까지 해도 괜찮아요. 쉬는 것도 공부의 일부예요.",
    "물 한 잔 마시고 창밖을 잠깐 바라봐요.",
    "지친 건 게을러서가 아니라 그만큼 애썼다는 뜻이에요.",
    "잘하지 않아도 돼요. 오늘 버틴 것만으로도 대단해요.",
    "잠을 푹 자는 것도 내일을 위한 준비예요.",
  ],
  today: [
    "오늘 여기까지 온 나에게 고맙다고 말해줘요.",
    "작은 걸음도 걸음이에요.",
    "마음이 복잡할 땐 숨 한 번 크게 쉬고 다시 시작해요.",
    "당신이 있어서 다행인 사람이 분명히 있어요.",
  ],
};

export type RestCard = { category: RestCategory; text: string };

/** 고른 상황(또는 전체)에서 한 장을 뽑는다. 바로 앞 카드와 같은 카드는 다시 뽑지 않는다. */
export function pickRestCard(filter: RestCategory | "all", previous: string | null, random: () => number = Math.random): RestCard {
  const pool: RestCard[] = (filter === "all" ? REST_CATEGORIES.map(item => item.key) : [filter])
    .flatMap(category => REST_CARDS[category].map(text => ({ category, text })));
  const choices = pool.length > 1 ? pool.filter(card => card.text !== previous) : pool;
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
}

/** 1분 숨 고르기: 들숨 4초 + 날숨 6초를 6번(60초). */
export const BREATH_IN_SECONDS = 4;
export const BREATH_OUT_SECONDS = 6;
export const BREATH_TOTAL_SECONDS = 60;
export function breathPhase(elapsedMs: number) {
  const elapsed = Math.max(0, elapsedMs) / 1000;
  const cycle = BREATH_IN_SECONDS + BREATH_OUT_SECONDS;
  const within = elapsed % cycle;
  const inhale = within < BREATH_IN_SECONDS;
  return {
    done: elapsed >= BREATH_TOTAL_SECONDS,
    inhale,
    secondsLeftInPhase: Math.ceil(inhale ? BREATH_IN_SECONDS - within : cycle - within),
    remaining: Math.max(0, Math.ceil(BREATH_TOTAL_SECONDS - elapsed)),
    round: Math.min(BREATH_TOTAL_SECONDS / cycle, Math.floor(elapsed / cycle) + 1),
  };
}
