import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Загружает runtime-секрет в Worker: node scripts/put-secret.mjs ADMIN_BOOTSTRAP_SECRET
 * Значение берётся из env с тем же именем. Если переменная не задана — тихий пропуск
 * (секрет уже может существовать; wrangler deploy не удаляет секреты).
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const name = process.argv[2];
if (!name) {
  console.error("Usage: node scripts/put-secret.mjs <SECRET_NAME>");
  process.exit(2);
}
const value = process.env[name];
if (!value) {
  console.warn(`⚠ ${name} not set in environment — skipping secret upload (existing secret kept).`);
  process.exit(0);
}
const executable = process.platform === "win32" ? "npx.cmd" : "npx";
const result = spawnSync(
  executable,
  ["wrangler", "secret", "put", name, "--config", "workers/api/wrangler.toml"],
  {
    cwd: root,
    input: value,
    stdio: ["pipe", "inherit", "inherit"],
    env: process.env,
  },
);
process.exit(result.status ?? 1);
