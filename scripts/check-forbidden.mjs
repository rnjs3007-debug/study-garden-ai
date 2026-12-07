// 공개 저장소에 들어가면 안 되는 값(운영 프로젝트 ID, 운영 사이트 주소, 개인 계정, 개인 메일·전화번호)이 있는지 검사한다.
// 운영 값은 이 파일에 그대로 적지 않는다. 미리 계산한 해시(소금값 + 소문자 sha256)와만 비교한다.
// 추가로 로컬 환경변수(.env.local 또는 셸)에 값이 있으면 그 값도 검사하고, 없으면 그 항목만 건너뛴다.
// 찾으면 파일:줄과 항목 이름만 출력한다(값은 출력하지 않는다).
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SALT = "study-garden-portfolio:";
const hash = (value) => createHash("sha256").update(SALT + value.toLowerCase()).digest("hex");

// 해시 목록: 값은 원래 저장소에서만 알 수 있고 여기에는 남기지 않는다.
const HASHED = new Map([
  ["f41d73445e9f808def991d4f901a8de036d69a5f1b81d38d873d10b69a18b4ee", "운영 Supabase 프로젝트 ID"],
  ["f4d5c564ff58cd7553439d0e0e1b3c0280e993849eebd1a8f49a863bd07e4d97", "테스트 Supabase 프로젝트 ID"],
  ["c3fa2fb0e5ad2ab06aa2911e29721a2e2716f99003e177ed7f8e778bfb43e2a7", "운영 사이트 이름"],
  ["aa5fee6878cfe4fd935fa3ebc2acafb52ec99a2d50c9c47c7f8965bda2aa565d", "원래 저장소 계정"],
  ["967e247d2d9bacbd8c189c41365d096b7a95b9ec1ee79646e73f012b5b1ac2fe", "개인 메일 아이디"],
]);

// 값이 있으면 검사하고, 없으면 건너뛰는 환경변수 항목.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const envItems = [];
const prodUrl = process.env.PROD_SUPABASE_URL?.trim();
if (prodUrl) {
  try { envItems.push(["운영 Supabase 주소(PROD_SUPABASE_URL)", new URL(prodUrl).hostname.split(".")[0].toLowerCase()]); }
  catch { console.warn("[forbidden] PROD_SUPABASE_URL 형식이 올바르지 않아 이 항목은 건너뜁니다."); }
} else console.log("[forbidden] PROD_SUPABASE_URL 없음: 이 항목은 건너뜁니다.");
const extra = (process.env.FORBIDDEN_TEXT ?? "").split(",").map((v) => v.trim().toLowerCase()).filter((v) => v.length >= 4);
if (extra.length) extra.forEach((v, i) => envItems.push([`FORBIDDEN_TEXT ${i + 1}번째 값`, v]));
else console.log("[forbidden] FORBIDDEN_TEXT 없음: 이 항목은 건너뜁니다.");

// 항상 검사하는 형식.
const PATTERNS = [
  ["개인 메일 주소", /[A-Za-z0-9._%+-]+@(gmail|naver|daum|hanmail|kakao|nate|hotmail|outlook|icloud|yahoo)\.[a-z.]+/i],
  ["휴대폰 번호", /(^|[^0-9])01[016789][- .]?[0-9]{3,4}[- .]?[0-9]{4}([^0-9]|$)/],
  ["실제 Supabase 프로젝트 주소", /\b[a-z]{20}\.supabase\.co\b/],
];

const SKIP_DIRS = new Set([".git", "node_modules", ".next", "artifacts", "test-results", "playwright-report", ".playwright", ".netlify"]);
const SELF = "scripts/check-forbidden.mjs";
function listFiles() {
  if (existsSync(".git")) {
    try {
      return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" }).split("\n").filter(Boolean);
    } catch { /* git이 없으면 폴더를 직접 훑는다 */ }
  }
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (SKIP_DIRS.has(name)) continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path); else out.push(relative(".", path).replaceAll("\\", "/"));
    }
  };
  walk(".");
  return out;
}

const findings = [];
for (const file of listFiles()) {
  if (file === SELF || /\.(png|jpe?g|gif|ico|webp|woff2?)$/i.test(file) || /(^|\/)\.env\.local$/.test(file)) continue;
  let text;
  try { text = readFileSync(file, "utf8"); } catch { continue; }
  text.split(/\r?\n/).forEach((line, index) => {
    const where = `${file}:${index + 1}`;
    for (const token of line.match(/[A-Za-z0-9_-]{4,64}/g) ?? []) {
      const label = HASHED.get(hash(token));
      if (label) findings.push(`${where} ${label}`);
    }
    const lower = line.toLowerCase();
    for (const [label, value] of envItems) if (lower.includes(value)) findings.push(`${where} ${label}`);
    for (const [label, pattern] of PATTERNS) if (pattern.test(line)) findings.push(`${where} ${label}`);
  });
}

if (findings.length) {
  console.error(`[forbidden] 공개하면 안 되는 값 ${findings.length}건(값은 출력하지 않음):`);
  for (const finding of [...new Set(findings)]) console.error(`  ${finding}`);
  process.exit(1);
}
console.log("[forbidden] 통과: 공개하면 안 되는 값이 없습니다.");
