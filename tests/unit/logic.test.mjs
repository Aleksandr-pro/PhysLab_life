// Модульные тесты чистой логики: пароли, логины, даты, очистка данных карты.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePassword, loginFromName, meetsPasswordRules, hashPassword, verifyPassword } from "../../src/lib/password.ts";
import { addDays, isISODate } from "../../src/lib/dates.ts";
import { sanitizeData } from "../../src/lib/map-types.ts";

test("логин: транслит фамилии и первая буква имени", () => {
  assert.equal(loginFromName("Ерсенов Айдар"), "ersenov.a");
  assert.equal(loginFromName("Ахметова Гульнара Сериковна"), "ahmetova.g");
  assert.equal(loginFromName("Жумабаева Дильназ"), "zhumabaeva.d");
  assert.equal(loginFromName("Ким Даниил"), "kim.d");
});

test("логин: пустая строка не даёт пустой логин", () => {
  assert.equal(loginFromName("   "), "user");
});

test("пароль: не короче 8 знаков и не меньше 3 цифр, из фамилии латиницей", () => {
  for (let i = 0; i < 300; i++) {
    const p = generatePassword("Ким Даниил");
    assert.ok(meetsPasswordRules(p), `нарушено правило: ${p}`);
    assert.match(p, /^[a-z]+\d{4}$/);
  }
  assert.ok(generatePassword("Ерсенов Айдар").startsWith("ersenov"));
});

test("пароль: короткая фамилия дополняется именем и остаётся валидным", () => {
  const p = generatePassword("Ли Ян");
  assert.ok(p.startsWith("liyan"), p);
  assert.ok(meetsPasswordRules(p));
});

test("пароль: пустое ФИО всё равно даёт валидный пароль", () => {
  assert.ok(meetsPasswordRules(generatePassword("")));
});

test("хеш пароля: проверка правильного и неверного", () => {
  const h = hashPassword("secret-12345");
  assert.equal(verifyPassword("secret-12345", h), true);
  assert.equal(verifyPassword("secret-12346", h), false);
  assert.equal(verifyPassword("x", "мусор"), false);
});

test("даты: проверка формата и сдвиг", () => {
  assert.equal(isISODate("2026-12-20"), true);
  assert.equal(isISODate("2026-02-30"), false);
  assert.equal(isISODate("20.12.2026"), false);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("данные карты: мусор на входе превращается в пустую структуру", () => {
  const clean = sanitizeData({ features: "нет", legend: null, conclusion: 5 });
  assert.deepEqual(clean.features, []);
  assert.deepEqual(clean.legend, []);
  assert.equal(clean.conclusion, "");
});

test("данные карты: некорректный цвет заменяется на безопасный", () => {
  const clean = sanitizeData({
    legend: [{ id: "l1", kind: "point", sign: "dot", color: "javascript:alert(1)", name: "Точка" }],
    features: [],
  });
  assert.match(clean.legend[0].color, /^#[0-9a-f]{6}$/i);
});
