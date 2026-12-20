import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourceConfig = join(root, "workers/api/wrangler.toml");
const placeholder = "REPLACE_WITH_D1_DATABASE_ID";
// UUID базы: переменная имеет приоритет; последний фолбэк — известный UUID базы lab_plat
// (accountId-based идентификатор, не секрет; при пересоздании базы задайте PHYSICA_D1_DATABASE_ID)
const databaseId =
  process.env.PHYSICA_D1_DATABASE_ID ||
  process.env.D1_DATABASE_ID ||
  process.env.DB ||
  "8c5c49d0-3b39-46d3-a039-394d20d172a1";
const args = process.argv.slice(2);

if (!args.length) {
  console.error("Usage: node scripts/cloudflare-wrangler.mjs <wrangler args...>");
  process.exit(2);
}
if (!databaseId || !/^[a-f0-9-]{16,}$/i.test(databaseId)) {
  console.error(
    "Set PHYSICA_D1_DATABASE_ID (or D1_DATABASE_ID / DB) to the D1 database UUID in the Cloudflare Workers build environment. " +
      "UUID: Cloudflare dashboard → D1 → lab_plat → Overview.",
  );
  process.exit(2);
}

const tempConfig = join(root, "workers/api", `.wrangler-generated-${process.pid}-${randomUUID()}.toml`);
const source = readFileSync(sourceConfig, "utf8");
if (!source.includes(placeholder)) throw new Error("Expected D1 placeholder not found in workers/api/wrangler.toml");
writeFileSync(tempConfig, source.replaceAll(placeholder, databaseId));

const executable = process.platform === "win32" ? "npx.cmd" : "npx";
const result = spawnSync(executable, ["wrangler", ...args, "--config", tempConfig], {
  cwd: root,
  stdio: "inherit",
  env: process.env,
});
rmSync(tempConfig, { force: true });
process.exit(result.status ?? 1);
