import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
const directory = path.resolve("artifacts", "verify", stamp);
await mkdir(directory, { recursive: true });
const results = [];
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error("Run with npm run verify.");
// 프로젝트 기준 Node(.nvmrc)와 다르면 결과를 믿기 전에 알 수 있게 경고한다.
const expectedNode = (await import("node:fs")).readFileSync(".nvmrc", "utf8").trim();
const nodeMismatch = process.version !== `v${expectedNode}`;
if (nodeMismatch) console.warn(`[verify] 경고: 현재 Node ${process.version}, 프로젝트 기준 v${expectedNode}(.nvmrc). .nvmrc 버전의 Node로 맞춘 뒤 다시 실행하세요.`);

const steps = ["check:forbidden", "lint", "typecheck", "test", "build"];
for (const step of steps) {
  console.log(`\n[verify] ${step}`);
  const start = Date.now();
  let output = "";
  const result = await new Promise((resolve) => {
    const child = spawn(process.execPath, [npmCli, "run", step], {
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NO_COLOR: "1" },
      shell: false,
      windowsHide: true,
    });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on("data", (data) => { output += data.toString(); process.stdout.write(data); });
    }
    child.on("error", (error) => { output += error.stack; resolve(1); });
    child.on("close", (code) => resolve(code ?? 1));
  });
  await writeFile(path.join(directory, `${step}.log`), output);
  results.push({ step, exitCode: result, durationMs: Date.now() - start });
  if (result !== 0) { process.exitCode = 1; break; }
}
await writeFile(path.join(directory, "summary.json"), JSON.stringify({ startedAt: stamp, node: process.version, expectedNode: `v${expectedNode}`, nodeMismatch, results, passed: results.length === steps.length && results.every((result) => result.exitCode === 0) }, null, 2));
console.log(`\n[verify] Logs: ${directory}`);
