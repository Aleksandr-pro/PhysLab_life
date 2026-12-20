// СХЕМА — сгенерировано из workers/api/migrations/*.sql.
// Не редактируй вручную: при изменении миграций перегенерируй (см. docs/CLOUDFLARE.md).
// Все выражения идемпотентны (IF NOT EXISTS), поэтому безопасны при повторном запуске.
export const SCHEMA_STATEMENTS: string[] = [
  "CREATE TABLE IF NOT EXISTS rooms (\n  code TEXT PRIMARY KEY CHECK(length(code) = 6),\n  title TEXT NOT NULL,\n  lab_id TEXT NOT NULL DEFAULT 'density',\n  teacher_name TEXT NOT NULL,\n  teacher_token TEXT NOT NULL,\n  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'closed')),\n  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))\n)",
  "CREATE TABLE IF NOT EXISTS participants (\n  id TEXT PRIMARY KEY,\n  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,\n  display_name TEXT NOT NULL,\n  resume_token TEXT NOT NULL,\n  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))\n)",
  "CREATE INDEX IF NOT EXISTS participants_room_idx ON participants(room_code, joined_at)",
  "CREATE TABLE IF NOT EXISTS lab_results (\n  id TEXT PRIMARY KEY,\n  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,\n  participant_id TEXT REFERENCES participants(id) ON DELETE SET NULL,\n  lab_id TEXT NOT NULL,\n  payload TEXT NOT NULL CHECK(json_valid(payload)),\n  score REAL,\n  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))\n)",
  "CREATE INDEX IF NOT EXISTS results_room_idx ON lab_results(room_code, submitted_at)",
  "CREATE TABLE IF NOT EXISTS users (\n  id            TEXT PRIMARY KEY,\n  role          TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),\n  login         TEXT NOT NULL UNIQUE,\n  password_hash TEXT NOT NULL,\n  full_name     TEXT NOT NULL,\n  subject       TEXT CHECK (subject IN ('physics', 'chemistry', 'biology', 'geography')),\n  class_id      TEXT, -- ученики: класс, в котором они учатся\n  is_active     INTEGER NOT NULL DEFAULT 1,\n  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))\n)",
  "CREATE INDEX IF NOT EXISTS users_class_idx ON users(class_id, role)",
  "CREATE INDEX IF NOT EXISTS users_role_idx ON users(role)",
  "CREATE TABLE IF NOT EXISTS classes (\n  id         TEXT PRIMARY KEY,\n  name       TEXT NOT NULL,              -- напр. \"7А\"\n  grade      INTEGER,                    -- 5..11\n  subject    TEXT NOT NULL DEFAULT 'physics'\n             CHECK (subject IN ('physics', 'chemistry', 'biology', 'geography')),\n  owner_id   TEXT NOT NULL,              -- учитель-владелец (users.id)\n  archived   INTEGER NOT NULL DEFAULT 0,\n  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))\n)",
  "CREATE INDEX IF NOT EXISTS classes_owner_idx ON classes(owner_id)",
  "CREATE TABLE IF NOT EXISTS sections (\n  id         TEXT PRIMARY KEY,\n  class_id   TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,\n  title      TEXT NOT NULL,\n  position   INTEGER NOT NULL DEFAULT 0,\n  created_by TEXT NOT NULL,\n  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))\n)",
  "CREATE INDEX IF NOT EXISTS sections_class_idx ON sections(class_id, position)",
  "CREATE TABLE IF NOT EXISTS works (\n  id          TEXT PRIMARY KEY,\n  section_id  TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,\n  type        TEXT NOT NULL CHECK (type IN ('practical', 'lab', 'visualization')),\n  title       TEXT NOT NULL,\n  description TEXT,\n  lab_id      TEXT,                      -- ссылка на виртуальную лабораторию (напр. 'density')\n  content     TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(content)), -- этапы, теория, параметры сцены\n  position    INTEGER NOT NULL DEFAULT 0,\n  is_published INTEGER NOT NULL DEFAULT 1,\n  created_by  TEXT NOT NULL,\n  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))\n)",
  "CREATE INDEX IF NOT EXISTS works_section_idx ON works(section_id, position)",
  "CREATE TABLE IF NOT EXISTS assignments (\n  id          TEXT PRIMARY KEY,\n  work_id     TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,\n  class_id    TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,\n  assigned_by TEXT NOT NULL,\n  note        TEXT,\n  due_at      TEXT,\n  assigned_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),\n  UNIQUE (work_id, class_id)\n)",
  "CREATE INDEX IF NOT EXISTS assignments_class_idx ON assignments(class_id, assigned_at)",
  "CREATE TABLE IF NOT EXISTS assignment_reads (\n  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,\n  student_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  read_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),\n  PRIMARY KEY (assignment_id, student_id)\n)",
  "CREATE TABLE IF NOT EXISTS submissions (\n  id            TEXT PRIMARY KEY,\n  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,\n  student_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),\n  payload       TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload)), -- ответы, измерения, отчёт\n  auto_score    REAL,                    -- автоматическая оценка 0..10, если есть\n  submitted_at  TEXT,\n  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),\n  UNIQUE (assignment_id, student_id)\n)",
  "CREATE INDEX IF NOT EXISTS submissions_student_idx ON submissions(student_id, updated_at)",
  "CREATE INDEX IF NOT EXISTS submissions_assignment_idx ON submissions(assignment_id, status)",
  "CREATE TABLE IF NOT EXISTS grades (\n  submission_id TEXT PRIMARY KEY REFERENCES submissions(id) ON DELETE CASCADE,\n  score         INTEGER NOT NULL CHECK (score >= 0 AND score <= 10),\n  comment       TEXT,\n  teacher_id    TEXT NOT NULL,\n  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),\n  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))\n)",
  "CREATE TABLE IF NOT EXISTS sessions (\n  token_hash TEXT PRIMARY KEY,\n  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),\n  expires_at TEXT NOT NULL,\n  user_agent TEXT\n)",
  "CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id)",
  "CREATE TABLE IF NOT EXISTS invite_codes (\n  code        TEXT PRIMARY KEY,\n  created_by  TEXT NOT NULL,             -- админ, создавший код\n  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),\n  expires_at  TEXT,                      -- NULL = бессрочный\n  used_by     TEXT REFERENCES users(id) ON DELETE SET NULL,\n  used_at     TEXT,\n  note        TEXT                       -- для кого (напр. \"Учитель физики, Лицей №5\")\n)",
  "CREATE INDEX IF NOT EXISTS invites_used_idx ON invite_codes(used_by)",
];

let ready = false;

/**
 * Создаёт схему при первом запросе изола (прод-БД пустая: Workers Builds не запускает
 * wrangler d1 migrations apply). Дешёвая проверка SELECT — дальше только флаг в памяти.
 */
export async function ensureSchema(db: D1Database): Promise<void> {
  if (ready) return;
  try {
    await db.prepare("SELECT 1 FROM users LIMIT 1").first();
    ready = true;
    return;
  } catch { /* таблиц ещё нет — создаём */ }
  for (const sql of SCHEMA_STATEMENTS) {
    try {
      await db.prepare(sql).run();
    } catch (err) {
      console.error("[schema] failed:", err instanceof Error ? err.message : err, "|", sql.slice(0, 70));
    }
  }
  try {
    await db.prepare("SELECT 1 FROM users LIMIT 1").first();
    ready = true;
  } catch { /* следующий запрос повторит попытку */ }
}
