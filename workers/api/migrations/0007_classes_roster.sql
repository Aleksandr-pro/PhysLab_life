CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  teacher_account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 80),
  grade INTEGER CHECK(grade IS NULL OR grade BETWEEN 5 AND 11),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(teacher_account_id, name COLLATE NOCASE)
);
CREATE TABLE IF NOT EXISTS class_students (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 80),
  created_at TEXT NOT NULL,
  UNIQUE(class_id, display_name COLLATE NOCASE)
);
CREATE INDEX IF NOT EXISTS class_students_class_idx ON class_students(class_id, created_at);
ALTER TABLE rooms ADD COLUMN class_id TEXT REFERENCES classes(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS rooms_class_idx ON rooms(class_id, created_at DESC);
ALTER TABLE participants ADD COLUMN class_student_id TEXT REFERENCES class_students(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS participants_class_student_idx ON participants(class_student_id);
