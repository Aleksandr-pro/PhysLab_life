import { randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(password, salt, 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

const MAP: Record<string, string> = {
  а: "a", ә: "a", б: "b", в: "v", г: "g", ғ: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", қ: "k",
  л: "l", м: "m", н: "n", ң: "n", о: "o", ө: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ұ: "u", ү: "u", ф: "f", х: "h",
  һ: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", і: "i", ь: "", э: "e", ю: "yu", я: "ya",
};

/** Кириллица → латиница строчными буквами, всё остальное отбрасывается */
const translit = (s: string) => [...s.toLowerCase()].map((c) => MAP[c] ?? c).join("").replace(/[^a-z0-9]/g, "");

export function loginFromName(fullName: string) {
  const [last = "", first = ""] = fullName.trim().toLowerCase().split(/\s+/);
  const base = [translit(last), translit(first).slice(0, 1)].filter(Boolean).join(".");
  return base || "user";
}

/**
 * Пароль ученика: латиница из фамилии (при необходимости добавляется имя) + 4 цифры.
 * Гарантии: не короче 8 знаков и не меньше 3 цифр. Пример: Ersenov Aydar → «ersenov4817».
 */
export function generatePassword(fullName: string) {
  const [last = "", first = ""] = fullName.trim().split(/\s+/);
  let letters = translit(last);
  if (letters.length < 4) letters += translit(first);
  letters = (letters || "user").slice(0, 12).padEnd(4, "k");
  const digits = String(randomInt(1000, 10000));
  return `${letters}${digits}`;
}

/** Проверка требований к сгенерированному паролю (используется в тестах) */
export const meetsPasswordRules = (p: string) => p.length >= 8 && (p.match(/\d/g) ?? []).length >= 3;
