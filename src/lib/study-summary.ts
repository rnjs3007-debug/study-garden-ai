export type StudyItem = {
  id: string;
  subject: string;
  title: string;
  minutes: number | null;
  completed: boolean;
};

/** Each unique item counts once; an empty day is 0%, never NaN. */
export function summarizeStudy(items: readonly StudyItem[]) {
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  const completed = unique.filter((item) => item.completed).length;
  return {
    total: unique.length,
    completed,
    percent: unique.length === 0 ? 0 : Math.round((completed / unique.length) * 100),
    plannedMinutes: unique.reduce((sum, item) => sum + (item.minutes ?? 0), 0),
  };
}
