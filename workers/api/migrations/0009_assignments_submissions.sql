CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  teacher_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  lab_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 160),
  kind TEXT NOT NULL CHECK(kind IN ('practice','lab')),
  instructions TEXT NOT NULL DEFAULT '' CHECK(length(instructions)<=8000),
  due_at TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS assignments_class_idx ON assignments(class_id,status,created_at DESC);
CREATE TABLE IF NOT EXISTS assignment_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  class_student_id TEXT NOT NULL REFERENCES class_students(id) ON DELETE CASCADE,
  payload TEXT NOT NULL CHECK(json_valid(payload)),
  submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  score REAL CHECK(score IS NULL OR (score>=0 AND score<=10)),
  teacher_feedback TEXT NOT NULL DEFAULT '' CHECK(length(teacher_feedback)<=4000),
  graded_at TEXT,
  graded_by TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  UNIQUE(assignment_id,class_student_id)
);
CREATE INDEX IF NOT EXISTS assignment_submissions_by_assignment_idx ON assignment_submissions(assignment_id,submitted_at);
CREATE INDEX IF NOT EXISTS assignment_submissions_by_student_idx ON assignment_submissions(class_student_id,submitted_at DESC);
