// Локальный PostgreSQL для разработки и тестов (без установки на машину).
// Запуск: npm run db:local   → postgresql://postgres:postgres@127.0.0.1:5432/geophys
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";

const port = Number(process.env.PG_PORT || 5432);
const pg = new EmbeddedPostgres({
  databaseDir: process.env.PG_DATA || ".pgdata",
  user: "postgres",
  password: "postgres",
  port,
  persistent: true,
  onLog: () => {},
  onError: (e) => console.error(String(e)),
});

if (!existsSync((process.env.PG_DATA || ".pgdata") + "/PG_VERSION")) await pg.initialise();
await pg.start();
try {
  await pg.createDatabase("geophys");
} catch {
  // база уже есть
}
console.log(`PostgreSQL запущен: postgresql://postgres:postgres@127.0.0.1:${port}/geophys`);

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
