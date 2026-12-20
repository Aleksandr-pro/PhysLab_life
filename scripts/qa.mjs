#!/usr/bin/env node
/**
 * QA Lab_platform — «реальные данные», роли, перекрытия, ссылки, анти-ИИ-дизайн.
 * Запуск:  npm run qa        (нужен запущенный сайт: dev :3000 или QA_BASE=url)
 * Правила частично из установленных скиллов: taste-skill (glow/hover/copy),
 * frontend-design (анти-ИИ-рассказы), web-design-guidelines (структура).
 */
import { readFileSync, readdirSync, statSync, writeFileSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = process.env.QA_BASE || "http://localhost:3000";
const fails = [];
const warns = [];
const passes = [];
const check = (name, ok, detail = "") => (ok ? passes : fails).push(ok ? name : `${name}${detail ? ` — ${detail}` : ""}`);
const warn = (name, detail = "") => warns.push(`${name}${detail ? ` — ${detail}` : ""}`);

/* ---------- 1. Все маршруты отвечают 200 ---------- */
const ROUTES = [
  "/", "/login", "/register", "/setup-admin", "/learn", "/lab", "/lab/density",
  "/rooms", "/student", "/teacher", "/admin", "/results", "/profile", "/learn/11/7/lab-5",
];

const html = {};
for (const r of ROUTES) {
  try {
    const res = await fetch(BASE + r, { redirect: "manual" });
    check(`HTTP ${r} → 200`, res.status === 200, `got ${res.status}`);
    if (res.status === 200) html[r] = await res.text();
  } catch (e) { check(`HTTP ${r} → 200`, false, String(e)); }
}

/* ---------- 2. Запрещённые маркеры в отрендеренном HTML ---------- */
const HTML_FORBIDDEN = [
  ["мок-имена", /STUDENTS_MOCK/],
  ["фейковый домен", /physica\.example/],
  ["демо-режим", /демо-режим|показан демо|Демо-режим|\(демо\)/i],
  ["старый дефолт-код", /K7X2P9/],
  ["fallback-текст API", /API пока недоступен/],
  ["placeholder-текст", /lorem ipsum/i],
  ["TODO в UI", />TODO|FIXME/],
  ["эмодзи-иконки", /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u],
  ["AI-иконка Sparkles", /lucide-sparkles/],
  ["мёртвый текст профайла", /SES-[A-Z0-9]+/],
];
for (const [r, text] of Object.entries(html)) {
  for (const [name, re] of HTML_FORBIDDEN) {
    const m = text.match(re);
    check(`HTML ${r}: нет «${name}»`, !m, m ? `найдено: ${String(m[0]).slice(0, 60)}` : "");
  }
}

/* ---------- 3. Исходники: моки и фейки ---------- */
function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    if (["node_modules", ".next", ".git", "skills", ".taste-skill"].includes(e)) continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs)$/.test(e)) out.push(p);
  }
  return out;
}
const SRC_FORBIDDEN = [
  ["STUDENTS_MOCK", /STUDENTS_MOCK/],
  ["physica.example", /physica\.example/],
  ["демо-фолбэк", /показан демо|Демо-режим/],
  ["TODO/FIXME", /TODO|FIXME/],
  ["логин-старый префикс PHYSICA", /\bPHYSICA_/],
];
for (const f of [...walk(join(ROOT, "app")), ...walk(join(ROOT, "components")), ...walk(join(ROOT, "lib"))]) {
  const text = readFileSync(f, "utf8");
  for (const [name, re] of SRC_FORBIDDEN) check(`src ${f.replace(ROOT + "/", "")}: нет «${name}»`, !re.test(text));
  // «меньше округлостей»: инлайн-радиусы только 4, 6 или круги 999
  for (const m of text.matchAll(/borderRadius:\s*(\d+)/g)) {
    const n = Number(m[1]);
    if (![4, 6, 999].includes(n)) check(`src ${f.replace(ROOT + "/", "")}: радиус ${n} ∉ {4,6,999}`, false);
  }
  // одна шкала типографики: у h2/h3 нет инлайн-размеров (решает CSS)
  if (/<h[23][^>]*fontSize/.test(text)) check(`src ${f.replace(ROOT + "/", "")}: h2/h3 без инлайн fontSize`, false);
}

/* ---------- 4. CSS: анти-ИИ-правила и перекрытия ---------- */
const css = readFileSync(join(ROOT, "app/globals.css"), "utf8");
check("CSS: нет radial-gradient (glow)", !/radial-gradient/.test(css));
check("CSS: нет linear-gradient (декоративный)", !/linear-gradient/.test(css));
check("CSS: карточки не поднимаются на hover (translateY)", !/\.card-hover:hover\{[^}]*translateY/.test(css));
check("CSS: фикс-бар на ПК не fixed (в min-width:768 — статичен)", !/@media\(min-width:768px\)\{[^}]*position:fixed/.test(css));
check("CSS: фикс-бар учитывает safe-area", /bottom:calc\(76px \+ env\(safe-area-inset-bottom\)\)/.test(css));
const cssRadii = [...css.matchAll(/border-radius:\s*(\d+)px/g)].map(m => Number(m[1])).filter(n => ![2, 4, 6].includes(n));
check("CSS: радиусы только {2,4,6} (единая система)", cssRadii.length === 0, `лишние: ${[...new Set(cssRadii)].join(", ")}`);
check("CSS: границы тихие (rgba, не сплошной индиго)", /--border:rgba\(/.test(css));
const shell = readFileSync(join(ROOT, "components/Shell.tsx"), "utf8");
check("Shell: контент учитывает safe-area снизу", /calc\(96px \+ env\(safe-area-inset-bottom\)\)/.test(shell));
check("Shell: лого без градиента", !/linear-gradient/.test(shell));
// Меню не мешают друг другу: боковое — только десктоп, верхнее/нижнее — только мобиле
check("Shell: боковое меню только ≥md (hidden md:flex)", /className="hidden md:flex"/.test(shell));
const mobileMenus = shell.split('className="md:hidden"').length - 1;
check("Shell: верхнее и нижнее меню только <md (2× md:hidden)", mobileMenus >= 2, `найдено ${mobileMenus}`);
const stepsTop = /sticky-steps\{position:sticky;top:(\d+)px/.exec(css);
check("CSS: липкий прогресс ниже топбара (top ≥ 70px)", !!stepsTop && Number(stepsTop[1]) >= 70, stepsTop ? stepsTop[1] : "нет правила");
check("Shell: нижнее меню учитывает safe-area (не перекрывает фикс-бары)", /env\(safe-area-inset-bottom\)/.test(shell));
check("lab-5: есть визуальная модель опыта", readFileSync(join(ROOT, "app/learn/11/7/lab-5/page.tsx"), "utf8").includes("RefractScene"));

/* ---------- 5. Роли ---------- */
check("Shell: есть навигация админа (ADMIN_NAV → /admin)", /admin:\s*\[[^\]]*\/admin/s.test(shell));
check("Shell: роль берётся из аккаунта, а не только из prop", /user\?\.role/.test(shell));
const login = readFileSync(join(ROOT, "app/login/page.tsx"), "utf8");
check("login: редирект для admin → /admin", /"admin" \? "\/admin"/.test(login));
const adminPage = readFileSync(join(ROOT, "app/admin/page.tsx"), "utf8");
check("admin: использует Shell с ролью admin", /Shell role="admin"/.test(adminPage));
const rooms = readFileSync(join(ROOT, "app/rooms/page.tsx"), "utf8");
check("rooms: создаёт комнату через реальный API", /api<\{ code: string \}>\("\/rooms"/.test(rooms));
check("rooms: участники опрашиваются с сервера", /\/rooms\/\$\{code\}|`\/rooms\/\$\{/.test(rooms));
check("rooms: группы из реального списка класса", /students\.map\(s => s\.fullName\)/.test(rooms));

/* ---------- 6. Ссылки: каждый внутренний href существует ---------- */
const KNOWN = new Set([...ROUTES, "/join"]);
const PREFIX = ["/teacher/class/", "/student/work/", "/learn/11/", "/lab/"];
const seen = new Set();
for (const text of Object.values(html)) {
  for (const m of text.matchAll(/href="(\/[^"#?]*)"/g)) {
    if (m[1].startsWith("/_next/")) continue; // статика Next, не маршруты
    seen.add(m[1]);
  }
}
for (const href of seen) {
  const ok = KNOWN.has(href) || PREFIX.some(p => href.startsWith(p));
  check(`ссылка ${href} ведёт на существующий маршрут`, ok);
}

/* ---------- 7. taste-skill copy-lint (копирайт страницы) ---------- */
try {
  const { spawnSync } = await import("node:child_process");
  const tmp = join(ROOT, ".qa-landing.html");
  if (html["/"]) {
    writeFileSync(tmp, html["/"], "utf8");
    const r = spawnSync(process.execPath, [join(ROOT, "skills/05_SPECIALIZED/taste-skill/scripts/copy-lint.mjs"), tmp, "--json"], { encoding: "utf8" });
    let report = null;
    try { report = JSON.parse(r.stdout || "null"); } catch {}
    if (report) {
      const findings = (report.files || []).flatMap(f => f.findings || []);
      const failsFound = findings.filter(f => f.sev === "FAIL");
      const warnsFound = findings.filter(f => f.sev === "WARN");
      for (const w of warnsFound) warn(`copy-lint: ${w.id}`, w.msg);
      check(`copy-lint (taste-skill): ${failsFound.length} FAIL`, failsFound.length === 0,
        failsFound.map(f => `${f.id}: ${f.msg}`).join(" | ").slice(0, 400));
    } else {
      warn("copy-lint: нет отчёта", (r.stderr || r.stdout || "").slice(0, 300));
    }
    try { unlinkSync(tmp); } catch {}
  }
} catch (e) { warn("copy-lint пропущен", String(e)); }

/* ---------- Итог ---------- */
console.log(`\nQA ${BASE}: ${passes.length} OK, ${fails.length} FAIL, ${warns.length} WARN\n`);
for (const w of warns) console.log(`  WARN  ${w}`);
for (const f of fails) console.log(`  FAIL  ${f}`);
if (!fails.length) console.log("  — все проверки пройдены —");
process.exit(fails.length ? 1 : 0);
