import { test, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFile, mkdir, writeFile } from "node:fs/promises";
vi.mock("@/app/garden/actions", () => ({ gardenCommand: vi.fn() }));
vi.mock("@/app/plans/actions", () => ({ changePlan: vi.fn() }));
vi.mock("@/app/homework/actions", () => ({ updateHomework: vi.fn() }));
import { GardenRoom } from "@/components/garden-room";
import { StudyNav } from "@/components/study-nav";

test("가상 정원 시각 검토 자료는 무음·가상 친구와 미저장 시간을 구분한다", async () => {
  const content = renderToStaticMarkup(createElement("main", { className: "pilot-shell pilot-wide" },
    createElement(StudyNav, { active: "garden" }),
    createElement(GardenRoom, { initial: { session: null, totalSeconds: 7800, sharing: false, presentCount: 3, serverNow: "2026-11-04T00:00:00Z" }, plans: [{ id: "synthetic", title: "수학 문제집 10~15쪽", minutes: 30 }] })));
  expect(content).toContain("무음"); expect(content).toContain("장식 캐릭터"); expect(content).toContain("공부 시작");
  expect(content).not.toContain("가상 정원 친구");
  expect(content).not.toContain("익명 인원에 포함하기");
  expect(content).not.toContain("<figcaption>");
  expect(content.match(/data-self="true"/g)).toHaveLength(1);
  if (process.env.GENERATE_UI_PREVIEW === "1") {
    const styles = await Promise.all(["src/app/globals.css", "src/app/garden/garden.css"].map(path => readFile(path, "utf8")));
    await mkdir("artifacts/ui", { recursive: true });
    // 언덕 화단 검사용: 꽃 23송이(잎 단계), 600송이(새싹 단계). 숫자는 꽃 수 규칙(2시간=1송이)으로 만든 가짜 누적 시간이다.
    for (const [name, totalSeconds] of [["garden-hills-23", 23 * 7200 + 3600], ["garden-hills-600", 600 * 7200 + 1800]] as const) {
      const body = renderToStaticMarkup(createElement("main", { className: "pilot-shell pilot-wide" },
        createElement(GardenRoom, { initial: { session: null, totalSeconds, sharing: false, presentCount: 0, serverNow: "2026-11-04T00:00:00Z" }, plans: [] })));
      await writeFile(`artifacts/ui/${name}.html`, `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${styles.join("\n").replace('@import "tailwindcss";', "")}</style></head><body>${body}</body></html>`);
    }
    await writeFile("artifacts/ui/garden-preview.html",`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${styles.join("\n").replace('@import "tailwindcss";', "")}</style></head><body>${content}</body></html>`);
  }
});
