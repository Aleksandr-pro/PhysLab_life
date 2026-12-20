/**
 * Генерация логинов и паролей учеников на основе ФИО.
 *
 * Правила (по ТЗ):
 *  - только латиница (кириллица и казахские буквы транслитерируются);
 *  - не менее 8 символов;
 *  - обязательно хотя бы 3 цифры;
 *  - формируются из ФИО ученика.
 *
 * Используется Cloudflare Worker'ом при массовом создании учеников.
 * Чистые функции без зависимостей — можно тестировать из Next.js и из Worker'а.
 */

/** Кириллица → латиница (русский + казахский). */
const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh",
  щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  ә: "a", ғ: "g", қ: "k", ң: "ng", ө: "o", ұ: "u", ү: "u", һ: "h", і: "i",
};

/** Транслитерация строки в латиницу (строчные буквы, без пробелов-мусора). */
export function translit(input: string): string {
  let out = "";
  for (const ch of input.toLowerCase()) {
    if (ch >= "a" && ch <= "z") { out += ch; continue; }
    if (ch >= "0" && ch <= "9") { out += ch; continue; }
    if (ch in TRANSLIT) { out += TRANSLIT[ch]; continue; }
    // пробелы и прочие символы пропускаются (разбивку делаем заранее)
  }
  return out;
}

/** Разбирает ФИО на части: [фамилия, имя, отчество?] (поддерживает и «Имя Фамилия»). */
export function splitFullName(fullName: string): string[] {
  return fullName.trim().split(/\s+/).filter(Boolean);
}

const DIGITS = "0123456789";

/** Случайные цифры (crypto-стабильно в Worker и браузере). */
function randomDigits(count: number): string {
  const buf = new Uint8Array(count);
  crypto.getRandomValues(buf);
  let s = "";
  for (const b of buf) s += DIGITS[b % 10];
  return s;
}

/** Доводит строку до minLen, добавляя цифры; добивает до ≥3 цифр. */
function pad(base: string, minLen = 8, minDigits = 3): string {
  let s = base;
  while (s.length < minLen) s += randomDigits(1);
  const digitCount = (s.match(/\d/g) || []).length;
  if (digitCount < minDigits) s += randomDigits(minDigits - digitCount);
  return s;
}

/** Убирает всё, кроме a-z0-9 и точки; склеивает и убирает краевые точки. */
function sanitize(s: string): string {
  return s
    .replace(/[^a-z0-9.]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

/**
 * Логин из ФИО: `фамилия.имя` + цифры. Латиница, ≥8 символов, ≥3 цифры.
 * `used` — существующие логины (для уникальности).
 */
export function generateLogin(fullName: string, used: ReadonlySet<string> = new Set()): string {
  const parts = splitFullName(fullName).map(translit);
  let base = sanitize(parts.length > 1 ? `${parts[0]}.${parts[1]}` : parts[0] || "student");
  if (!base) base = "student";
  for (let attempt = 0; attempt < 50; attempt++) {
    const suffix = attempt === 0 ? randomDigits(3) : randomDigits(4 + attempt);
    const candidate = pad(base + suffix);
    if (!used.has(candidate)) return candidate;
  }
  // Крайний случай: детерминированный счётчик
  let n = 1;
  let candidate: string;
  do {
    candidate = pad(`${base}${n++}${randomDigits(3)}`);
  } while (used.has(candidate));
  return candidate;
}

/**
 * Пароль из ФИО: `имя.фамилия` (обратный порядок к логину) + цифры.
 * Латиница, ≥8 символов, ≥3 цифры. Гарантированно отличается от логина.
 */
export function generatePassword(fullName: string): string {
  const parts = splitFullName(fullName).map(translit);
  const first = sanitize(parts[1] || parts[0] || "user");
  const last = sanitize(parts[0] || parts[1] || "user");
  const base = sanitize(`${first}.${last}`) || "user";
  let candidate = pad(`${base}${randomDigits(4)}`, 10, 4);
  // Пароль не должен совпадать с логином формата фамилия.имя+цифры:
  // порядок частей обратный, поэтому достаточно проверить на полное совпадение —
  // на практике исключено, но защищаемся детерминированно.
  if (candidate === base) candidate = `${candidate}${randomDigits(3)}`;
  return candidate;
}

export type StudentCredentials = { fullName: string; login: string; password: string };

/**
 * Генерирует учётные данные для списка ФИО.
 * Логины уникализируются внутри пакета (`used`).
 */
export function generateStudentCredentials(names: string[]): StudentCredentials[] {
  const used = new Set<string>();
  const out: StudentCredentials[] = [];
  for (const raw of names) {
    const fullName = raw.trim().replace(/\s+/g, " ");
    if (!fullName) continue;
    const login = generateLogin(fullName, used);
    used.add(login);
    out.push({ fullName, login, password: generatePassword(fullName) });
  }
  return out;
}

/** Проверка правил (для формы регистрации учителя). */
export function validateCredentials(login: string, password: string): string | null {
  const check = (v: string, what: string) => {
    if (v.length < 8) return `${what}: минимум 8 символов`;
    if (!/^[a-z0-9.]+$/.test(v)) return `${what}: только латиница, цифры и точка`;
    if ((v.match(/\d/g) || []).length < 3) return `${what}: минимум 3 цифры`;
    return null;
  };
  return check(login.toLowerCase(), "Логин") || check(password, "Пароль");
}
