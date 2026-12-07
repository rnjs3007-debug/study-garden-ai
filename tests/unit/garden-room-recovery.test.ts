import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";
import type { GardenState } from "../../src/lib/garden";

// Lightweight hook harness: exercise the component's actual event handlers and
// disabled props without adding a DOM runtime dependency to the application.
const harness = vi.hoisted(() => ({ values: [] as unknown[], refs: [] as { current: unknown }[], valueIndex: 0, refIndex: 0, effects: [] as (() => void | (() => void))[], command: vi.fn() }));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useState: (initial: unknown) => {
    const i = harness.valueIndex++;
    if (!(i in harness.values)) harness.values[i] = initial;
    return [harness.values[i], (next: unknown) => { harness.values[i] = next; }];
  },
  useRef: (initial: unknown) => {
    const i = harness.refIndex++;
    harness.refs[i] ??= { current: initial };
    return harness.refs[i];
  },
  useCallback: (callback: unknown) => callback,
  useEffect: (effect: () => void | (() => void)) => { harness.effects.push(effect); },
}));
vi.mock("../../src/app/garden/actions", () => ({ gardenCommand: harness.command }));
vi.mock("@/app/plans/actions", () => ({ changePlan: vi.fn() }));
vi.mock("@/app/homework/actions", () => ({ updateHomework: vi.fn() }));
import { GardenRoom } from "../../src/components/garden-room";

const initial: GardenState = { session: null, totalSeconds: 0, presentCount: 0, sharing: false, serverNow: "2026-11-04T00:00:00Z" };
type Element = ReactElement<{ children?: ReactNode; disabled?: boolean; onClick?: () => void }>;
function walk(node: ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(walk);
  if (!node || typeof node !== "object" || !("props" in node)) return [];
  const el = node as Element;
  return [el, ...walk(el.props.children)];
}
function render(state = initial) {
  harness.valueIndex = 0; harness.refIndex = 0; harness.effects = [];
  return GardenRoom({ initial: state, plans: [] });
}
function button(tree: ReactNode, name: string) {
  const found = walk(tree).find(el => el.type === "button" && el.props.children === name);
  if (!found) throw new Error(`Button not found: ${name}`);
  return found;
}
const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
beforeEach(() => { harness.values = []; harness.refs = []; harness.effects = []; harness.command.mockReset(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const runningSession = { id: "test", plan_id: null, status: "running" as const, elapsed_seconds: 0, running_since: initial.serverNow, started_at: initial.serverNow, ended_at: null };
function runEffects() {
  const cleanups = harness.effects.map(effect => effect());
  return () => cleanups.forEach(cleanup => { if (cleanup) cleanup(); });
}

test("previously shared presence is turned off exactly once and no heartbeat follows", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("addEventListener", vi.fn());
  vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("document", { visibilityState: "visible" });
  const shared: GardenState = { ...initial, sharing: true, session: runningSession };
  let resolve!: (result: { data: GardenState }) => void;
  harness.command.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  render(shared);
  const cleanup = runEffects();
  vi.advanceTimersByTime(0);
  expect(harness.command).toHaveBeenCalledTimes(1);
  expect(harness.command).toHaveBeenCalledWith("presence", null, null, false);
  // The opt-out shares the request lock, so controls stay disabled until it returns.
  const pending = render(shared);
  expect(button(pending, "잠깐 쉬기").props.disabled).toBe(true);
  expect(button(pending, "공부 마치고 저장").props.disabled).toBe(true);
  expect(walk(pending).find(el => el.type === "input")).toBeUndefined();
  const off: GardenState = { ...shared, sharing: false };
  resolve({ data: off }); await flush();
  expect(button(render(shared), "잠깐 쉬기").props.disabled).toBe(false);
  vi.advanceTimersByTime(5 * 60000); await flush();
  expect(harness.command).toHaveBeenCalledTimes(1);
  cleanup();
});

test("private garden sends no presence request even while studying", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("addEventListener", vi.fn());
  vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("document", { visibilityState: "visible" });
  render({ ...initial, session: runningSession });
  const cleanup = runEffects();
  vi.advanceTimersByTime(5 * 60000); await flush();
  expect(harness.command).not.toHaveBeenCalled();
  cleanup();
});

test("leaving the garden while running pauses once; pagehide sends a beacon and marks the session", async () => {
  vi.useFakeTimers();
  const listeners: Record<string, () => void> = {};
  const beacon = vi.fn(() => true);
  const storage = new Map<string, string>();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("addEventListener", vi.fn((name: string, handler: () => void) => { listeners[name] = handler; }));
  vi.stubGlobal("removeEventListener", vi.fn());
  vi.stubGlobal("sessionStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => void storage.set(key, value), removeItem: (key: string) => void storage.delete(key) });
  vi.stubGlobal("navigator", { sendBeacon: beacon });
  vi.stubGlobal("document", { visibilityState: "visible" });
  render({ ...initial, session: runningSession });
  const cleanup = runEffects();
  // 휴대폰 잠금·앱 전환은 visibilitychange라 반응하지 않는다(등록 자체가 없음).
  expect(Object.keys(listeners)).toEqual(["pagehide"]);
  listeners.pagehide();
  expect(beacon).toHaveBeenCalledTimes(1);
  expect(storage.get("study-garden:auto-paused")).toBe(runningSession.id);
  harness.command.mockResolvedValue({ data: initial });
  cleanup();
  vi.advanceTimersByTime(0); await flush();
  expect(harness.command).toHaveBeenCalledExactlyOnceWith("pause", runningSession.id);
});

test("lost start response recovered by status then ended receives a fresh start id", async () => {
  harness.command.mockRejectedValueOnce(new Error("response lost"));
  button(render(), "공부 시작").props.onClick!(); await flush();
  const firstId = harness.command.mock.calls[0][1] as string;
  const running: GardenState = { ...initial, session: { id: firstId, plan_id: null, status: "running", elapsed_seconds: 0, running_since: initial.serverNow, started_at: initial.serverNow, ended_at: null } };
  harness.command.mockResolvedValueOnce({ data: running });
  button(render(), "상태 새로고침").props.onClick!(); await flush();
  harness.command.mockResolvedValueOnce({ data: initial });
  button(render(), "공부 마치고 저장").props.onClick!(); await flush();
  harness.command.mockResolvedValueOnce({ data: initial });
  button(render(), "공부 시작").props.onClick!(); await flush();
  expect(harness.command.mock.calls[3][0]).toBe("start");
  expect(harness.command.mock.calls[3][1]).not.toBe(firstId);
});

test("unknown failed start retries with the same id to avoid duplicate sessions", async () => {
  harness.command.mockRejectedValue(new Error("response lost"));
  button(render(), "공부 시작").props.onClick!(); await flush();
  const firstId = harness.command.mock.calls[0][1];
  button(render(), "공부 시작").props.onClick!(); await flush();
  expect(harness.command.mock.calls[1][1]).toBe(firstId);
});
