-- 0002_platform.sql — школьная платформа: пользователи, классы, разделы, работы, назначения, сдачи, оценки
PRAGMA foreign_keys = ON;

-- Пользователи (роли: admin / teacher / student)
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
  login         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  subject       TEXT CHECK (subject IN ('physics', 'chemistry', 'biology', 'geography')),
  class_id      TEXT, -- ученики: класс, в котором они учатся
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS users_class_idx ON users(class_id, role);
CREATE INDEX IF NOT EXISTS users_role_idx ON users(role);

-- Классы (создаёт учитель; предмет — закреплённый предмет учителя)
CREATE TABLE IF NOT EXISTS classes (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,              -- напр. "7А"
  grade      INTEGER,                    -- 5..11
  subject    TEXT NOT NULL DEFAULT 'physics'
             CHECK (subject IN ('physics', 'chemistry', 'biology', 'geography')),
  owner_id   TEXT NOT NULL,              -- учитель-владелец (users.id)
  archived   INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS classes_owner_idx ON classes(owner_id);

-- Разделы внутри класса (названия задаёт учитель/админ)
CREATE TABLE IF NOT EXISTS sections (
  id         TEXT PRIMARY KEY,
  class_id   TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  position   INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS sections_class_idx ON sections(class_id, position);

-- Работы: практическая / лабораторная / визуализация процесса
CREATE TABLE IF NOT EXISTS works (
  id          TEXT PRIMARY KEY,
  section_id  TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('practical', 'lab', 'visualization')),
  title       TEXT NOT NULL,
  description TEXT,
  lab_id      TEXT,                      -- ссылка на виртуальную лабораторию (напр. 'density')
  content     TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(content)), -- этапы, теория, параметры сцены
  position    INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_by  TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS works_section_idx ON works(section_id, position);

-- Назначения работы классу (уведомление ученикам)
CREATE TABLE IF NOT EXISTS assignments (
  id          TEXT PRIMARY KEY,
  work_id     TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  class_id    TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  assigned_by TEXT NOT NULL,
  note        TEXT,
  due_at      TEXT,
  assigned_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (work_id, class_id)
);
CREATE INDEX IF NOT EXISTS assignments_class_idx ON assignments(class_id, assigned_at);

-- Прочитано учеником (для плашки «вам назначено»)
CREATE TABLE IF NOT EXISTS assignment_reads (
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (assignment_id, student_id)
);

-- Сдачи работ (автоотправка по завершении)
CREATE TABLE IF NOT EXISTS submissions (
  id            TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  payload       TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload)), -- ответы, измерения, отчёт
  auto_score    REAL,                    -- автоматическая оценка 0..10, если есть
  submitted_at  TEXT,
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (assignment_id, student_id)
);
CREATE INDEX IF NOT EXISTS submissions_student_idx ON submissions(student_id, updated_at);
CREATE INDEX IF NOT EXISTS submissions_assignment_idx ON submissions(assignment_id, status);

-- Оценки учителя, 0..10 (одна текущая оценка на сдачу, перепостановка перезаписывает)
CREATE TABLE IF NOT EXISTS grades (
  submission_id TEXT PRIMARY KEY REFERENCES submissions(id) ON DELETE CASCADE,
  score         INTEGER NOT NULL CHECK (score >= 0 AND score <= 10),
  comment       TEXT,
  teacher_id    TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Сессии входа (хранится sha256-хэш токена)
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at TEXT NOT NULL,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
