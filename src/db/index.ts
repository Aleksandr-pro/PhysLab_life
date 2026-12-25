import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "./schema";
import { DDL } from "./ddl";

export type Db = DrizzleD1Database<typeof schema>;

const instances = new WeakMap<object, Db>();

/** Экземпляр drizzle, привязанный к биндингу DB текущего запроса Cloudflare. */
export function getDb(): Db {
  const { env } = getCloudflareContext();
  const d1 = (env as { DB?: D1Database }).DB;
  if (!d1) throw new Error("Биндинг D1 «DB» не найден: проверьте wrangler.toml");
  let db = instances.get(d1);
  if (!db) {
    db = drizzle(d1, { schema });
    instances.set(d1, db);
  }
  return db;
}

/**
 * Совместимый с прежним кодом объект `db`: каждый вызов берёт экземпляр текущего запроса.
 * Транзакций в D1 нет — пакетные операции выполняются через db.batch([...]).
 */
export const db = new Proxy({} as Db, {
  get(_target, prop) {
    const current = getDb();
    const value = Reflect.get(current, prop, current);
    return typeof value === "function" ? value.bind(current) : value;
  },
});

let schemaReady: Promise<void> | null = null;

/** Создаёт таблицы, если их ещё нет. Один раз на экземпляр Worker. */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const { env } = getCloudflareContext();
      const d1 = (env as { DB: D1Database }).DB;
      await d1.batch(DDL.map((sql) => d1.prepare(sql)));
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}
