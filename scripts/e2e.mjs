// Сквозной тест по HTTP против собранного сайта Cloudflare (OpenNext) и локальной D1.
// Нужна сборка (npm run build). Что делает: чистое состояние D1 → wrangler dev на :3100 → сценарий → остановка.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";

const PORT = Number(process.env.E2E_PORT || 3100);
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN = { login: "admin", password: "adminpass2026" };
const STATE = ".wrangler/e2e-state";

if (!existsSync(".open-next/worker.js")) {
  console.error("Нет сборки. Сначала: npm run build");
  process.exit(1);
}

let passed = 0;
const step = (name) => console.log(`  ✓ ${name}`);
const check = (name, fn) => {
  try {
    fn();
    passed++;
    step(name);
  } catch (e) {
    console.error(`  ✗ ${name}\n    ${e.message}`);
    throw e;
  }
};

/* ---------- база (локальная D1 = SQLite-файл в состоянии wrangler) ---------- */
function findD1File(dir) {
  if (!existsSync(dir)) return null;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      const found = findD1File(p);
      if (found) return found;
    } else if (name.endsWith(".sqlite")) {
      return p;
    }
  }
  return null;
}

function resetDatabase() {
  rmSync(STATE, { recursive: true, force: true });
}

function sql(text, params = []) {
  const file = findD1File(join(STATE, "v3", "d1"));
  if (!file) throw new Error("Файл локальной D1 не найден");
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    return db.prepare(text).all(...params);
  } finally {
    db.close();
  }
}

/* ---------- сервер ---------- */
function startServer() {
  const child = spawn(
    "npx",
    [
      "wrangler", "dev",
      "--ip", "127.0.0.1",
      "--port", String(PORT),
      "--persist-to", STATE,
      "--var", `ADMIN_LOGIN:${ADMIN.login}`,
      "--var", `ADMIN_PASSWORD:${ADMIN.password}`,
      "--var", "ADMIN_NAME:Администратор теста",
    ],
    {
      detached: true, // отдельная группа: остановка убивает и npx, и сам сервер
      env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  child.logs = () => log;
  return child;
}

async function waitReady() {
  for (let i = 0; i < 240; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch {
      // ещё не поднят
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Сервер не поднялся за 120 секунд");
}

/* ---------- вызов серверных действий (протокол Next Server Actions) ---------- */
const manifest = JSON.parse(readFileSync(".open-next/server-functions/default/.next/server/server-reference-manifest.json", "utf8"));
const ACTION = Object.fromEntries(Object.entries(manifest.node).map(([id, v]) => [v.exportedName, id]));

function encodeArgs(args) {
  // Порядок важен: сначала записи FormData с ключами `_<n>_<имя>`, затем корень «0»
  const fd = new FormData();
  let n = 0;
  const root = args.map((a) => {
    if (a instanceof FormData) {
      n++;
      for (const [k, v] of a.entries()) fd.append(`_${n}_${k}`, v);
      return `$K${n}`;
    }
    return a;
  });
  fd.append("0", JSON.stringify(root));
  return fd;
}

const form = (obj) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.append(k, String(v));
  return f;
};

/** Действие отправляется на страницу, где оно используется (так браузер ставит cookie при входе и выходе) */
const ACTION_PAGE = { login: "/login", logout: "/account", changePassword: "/account" };

async function action(name, args, cookie) {
  const res = await fetch(`${BASE}${ACTION_PAGE[name] ?? "/"}`, {
    method: "POST",
    headers: { "Next-Action": ACTION[name], Accept: "text/x-component", ...(cookie ? { Cookie: cookie } : {}) },
    body: encodeArgs(args),
    redirect: "manual",
  });
  const text = await res.text();
  const line = text.split("\n").find((l) => l.startsWith("1:"));
  let result = null;
  if (line) {
    try {
      result = JSON.parse(line.slice(2));
    } catch {
      result = line.slice(2);
    }
  }
  const setCookie = res.headers.getSetCookie().find((c) => c.startsWith("gp_session="));
  return {
    status: res.status,
    // Next дописывает режим навигации: «/path;push» → «/path»
    redirect: res.headers.get("x-action-redirect")?.split(";")[0] ?? null,
    result,
    text,
    cookie: setCookie ? setCookie.split(";")[0] : null,
  };
}

async function page(path, cookie) {
  const res = await fetch(`${BASE}${path}`, { headers: cookie ? { Cookie: cookie } : {}, redirect: "manual" });
  return { status: res.status, location: res.headers.get("location"), html: await res.text() };
}

const todayAlmaty = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" }).format(new Date());
const plusDays = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/* ---------- сценарий ---------- */
async function scenario() {
  const WEAK = /^[a-z]+\d{4}$/;
  const rules = (p) => p.length >= 8 && (p.match(/\d/g) ?? []).length >= 3;

  console.log("Доступ без входа");
  {
    const home = await page("/teacher");
    check("неавторизованный отправляется на вход из кабинета учителя", () => assert.match(home.location ?? "", /\/login$/));
    const login = await page("/login");
    check("страница входа открывается", () => assert.equal(login.status, 200));
    check("на странице входа нет демо-паролей", () => {
      assert.doesNotMatch(login.html, /student123|teacher123|admin123|Демо/);
    });
  }

  console.log("Вход администратора");
  let adminCookie;
  {
    const bad = await action("login", [null, form({ login: ADMIN.login, password: "не-тот" })]);
    check("неверный пароль отклоняется с понятной ошибкой", () =>
      assert.equal(bad.result?.error, "Неверный логин или пароль"));
    const ok = await action("login", [null, form({ login: ADMIN.login, password: ADMIN.password })]);
    check("администратор входит и получает сессию", () => {
      assert.ok(ok.cookie, "нет cookie сессии");
      adminCookie = ok.cookie;
    });
    const adm = await page("/admin", adminCookie);
    check("админ-панель открывается", () => assert.equal(adm.status, 200));
  }

  console.log("Классы и учителя");
  await action("createClass", [null, form({ grade: 7, letter: "А" })], adminCookie).then((r) =>
    check("класс 7 «А» создан", () => assert.match(r.result?.ok ?? "", /создан/)));
  const dupClass = await action("createClass", [null, form({ grade: 7, letter: "А" })], adminCookie);
  check("повторный класс не создаётся", () => assert.equal(dupClass.result?.error, "Такой класс уже есть"));

  const teacherRes = await action("createUsers", [null, form({ role: "teacher", names: "Ахметова Гульнара Сериковна" })], adminCookie);
  const teacher = teacherRes.result?.created?.[0];
  check("учитель создан с логином и паролем из ФИО", () => {
    assert.ok(teacher, JSON.stringify(teacherRes.result));
    assert.equal(teacher.login, "ahmetova.g");
    assert.ok(rules(teacher.password), `пароль не по правилам: ${teacher.password}`);
  });

  const [cls] = await sql("select id from gp_classes where grade = 7 and letter = 'А'");
  const [tRow] = await sql("select id from gp_users where login = ?", [teacher.login]);
  const linked = await action("setClassTeachers", [null, form({ classId: cls.id, teacher: tRow.id })], adminCookie);
  check("учитель привязан к классу", () => assert.equal(linked.result?.ok, "Сохранено"));

  console.log("Ученики (массовое создание)");
  const studentRes = await action(
    "createUsers",
    [null, form({ role: "student", classId: cls.id, names: "Ерсенов Айдар\nКим Даниил\nЖумабаева Дильназ" })],
    adminCookie,
  );
  const students = studentRes.result?.created ?? [];
  check("создано 3 ученика одним действием", () => assert.equal(students.length, 3));
  check("логины из ФИО (транслит, фамилия и инициал)", () => {
    assert.deepEqual(
      students.map((s) => s.login),
      ["ersenov.a", "kim.d", "zhumabaeva.d"],
    );
  });
  check("пароли учеников: ≥8 знаков, ≥3 цифры, из фамилии, все разные", () => {
    for (const s of students) {
      assert.ok(rules(s.password), `пароль не по правилам: ${s.password}`);
      assert.match(s.password, WEAK);
    }
    assert.equal(new Set(students.map((s) => s.password)).size, 3);
  });
  const tooMany = Array.from({ length: 51 }, (_, i) => `Ученик Номер${i}`).join("\n");
  const big = await action("createUsers", [null, form({ role: "student", classId: cls.id, names: tooMany })], adminCookie);
  check("больше 50 имён за раз не принимается", () => assert.equal(big.result?.error, "За один раз можно добавить до 50 человек"));
  const noClass = await action("createUsers", [null, form({ role: "student", names: "Петров Артём" })], adminCookie);
  check("ученик без класса не создаётся", () => assert.equal(noClass.result?.error, "Для ученика выберите класс"));

  console.log("Задание учителя");
  const tLogin = await action("login", [null, form({ login: teacher.login, password: teacher.password })]);
  check("учитель входит по сгенерированному паролю", () => assert.ok(tLogin.cookie));
  const teacherCookie = tLogin.cookie;
  const today = todayAlmaty();
  const created = await action(
    "saveAssignment",
    [
      null,
      form({
        classId: cls.id,
        title: "Рельеф Казахстана: горы и равнины",
        workType: "practical",
        mapRegion: "kz",
        mapTheme: "contour",
        assignedDate: today,
        dueDate: plusDays(today, 7),
        instructions: "Нанесите основные формы рельефа.",
        tasks: "Отметьте пик Хан-Тенгри\nПокажите впадину Карагие",
      }),
    ],
    teacherCookie,
  );
  check("задание сохранено и открывается страница задания", () => assert.match(created.redirect ?? "", /^\/teacher\/assignment\/\d+$/));
  const assignmentId = Number(created.redirect.split("/").pop());
  const badDates = await action(
    "saveAssignment",
    [null, form({ classId: cls.id, title: "Х", workType: "homework", mapRegion: "kz", mapTheme: "contour", assignedDate: "2026-12-20", dueDate: "2026-12-01" })],
    teacherCookie,
  );
  check("срок раньше даты выдачи отклоняется", () => assert.equal(badDates.result?.error, "Срок сдачи раньше даты выдачи"));

  console.log("Работа ученика");
  const sLogin = await action("login", [null, form({ login: students[0].login, password: students[0].password })]);
  check("ученик входит по логину и паролю из таблицы", () => assert.ok(sLogin.cookie));
  const studentCookie = sLogin.cookie;
  const home = await page("/student", studentCookie);
  check("ученик видит задание на своей главной", () => assert.match(home.html, /Рельеф Казахстана/));
  check("в списке работ — реальная миниатюра карты (SVG из данных)", () => assert.match(home.html, /aria-label="Карта Казахстана"/));
  const admOnStudent = await page("/admin", studentCookie);
  check("ученик не попадает в админ-панель", () => assert.match(admOnStudent.location ?? "", /\/student$/));

  const legend = [{ id: "l1", kind: "point", sign: "peak", color: "#1c1c1c", name: "Вершина" }];
  const features = [{ id: "f1", type: "point", legendId: "l1", points: [[1100, 500]], label: "Хан-Тенгри 7010" }];
  const draft = await action("saveWork", [assignmentId, { legend, features, conclusion: "", done: [] }, false], studentCookie);
  check("черновик сохраняется", () => assert.equal(draft.result?.error, undefined));
  const emptySubmit = await action("saveWork", [assignmentId, { legend: [], features: [], conclusion: "", done: [] }, true], studentCookie);
  check("пустую карту сдать нельзя", () => assert.equal(emptySubmit.result?.error, "На карте пока ничего не отмечено"));
  const submit = await action("saveWork", [assignmentId, { legend, features, conclusion: "Пик на севере Тянь-Шаня.", done: [0] }, true], studentCookie);
  check("работа сдаётся", () => assert.equal(submit.result?.error, undefined));
  const again = await action("saveWork", [assignmentId, { legend, features, conclusion: "", done: [] }, true], studentCookie);
  check("после сдачи работа не меняется", () => assert.match(again.result?.error ?? "", /уже отправлена/));

  console.log("Проверка и оценка учителем");
  const [sub] = await sql("select s.id, s.status from gp_submissions s join gp_users u on u.id = s.student_id where u.login = ?", [students[0].login]);
  check("в базе работа со статусом «submitted»", () => assert.equal(sub.status, "submitted"));
  const pending = await page("/teacher/check", teacherCookie);
  check("работа видна в очереди проверки", () => assert.equal(pending.status, 200));
  const badGrade = await action("reviewSubmission", [{ submissionId: sub.id, action: "grade", grade: 11, comment: "" }], teacherCookie);
  check("оценка вне диапазона 1–10 отклоняется", () => assert.equal(badGrade.result?.error, "Выберите оценку от 1 до 10"));
  const graded = await action("reviewSubmission", [{ submissionId: sub.id, action: "grade", grade: 9, comment: "Хорошая работа" }], teacherCookie);
  check("учитель ставит оценку 9", () => assert.deepEqual(graded.result, {}));
  const [after] = await sql("select status, grade from gp_submissions where id = ?", [sub.id]);
  check("в базе оценка 9 и статус «graded»", () => {
    assert.equal(after.status, "graded");
    assert.equal(after.grade, 9);
  });
  const grades = await page("/student/grades", studentCookie);
  check("ученик видит оценку в разделе «Оценки»", () => assert.match(grades.html, /\b9\b/));

  console.log("Права и выход");
  const tAdmin = await page("/admin", teacherCookie);
  check("учитель не попадает в админ-панель", () => assert.match(tAdmin.location ?? "", /\/teacher$/));
  const logout = await action("logout", [], studentCookie);
  check("выход выполняется", () => assert.equal(logout.status, 200));
  const afterLogout = await page("/student", studentCookie);
  check("после выхода доступ закрыт", () => assert.match(afterLogout.location ?? "", /\/login$/));

  console.log("Карты и рельеф");
  const kz = await fetch(`${BASE}/maps/kz.json`);
  check("геоданные карты Казахстана отдаются", () => assert.equal(kz.status, 200));
  const hasRelief = existsSync("public/maps/kz.jpg") && existsSync("public/maps/world.jpg");
  const relief = await fetch(`${BASE}/maps/kz.jpg`);
  const newPage = await page("/teacher/new", teacherCookie);
  if (hasRelief) {
    check("рельеф загружен: файл отдаётся, предупреждения нет", () => {
      assert.equal(relief.status, 200);
      assert.doesNotMatch(newPage.html, /Рельеф пока не загружен/);
    });
  } else {
    check("рельефа нет: файл не найден и учитель видит предупреждение", () => {
      assert.equal(relief.status, 404);
      assert.match(newPage.html, /Рельеф пока не загружен/);
    });
  }
  const assignmentPage = await page(`/teacher/assignment/${assignmentId}`, teacherCookie);
  check("страница задания открывается учителю", () => assert.equal(assignmentPage.status, 200));

  console.log(`\nВсе проверки пройдены: ${passed}`);
}

/* ---------- запуск ---------- */
console.log("Готовлю чистую базу и сервер");
resetDatabase();
const server = startServer();
let code = 0;
try {
  await waitReady();
  await scenario();
} catch (e) {
  code = 1;
  console.error(`\nПровал: ${e.message}`);
  console.error("--- лог сервера (хвост) ---\n" + server.logs().slice(-2000));
} finally {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    // уже остановлен
  }
  await new Promise((r) => setTimeout(r, 800));
}
process.exit(code);
