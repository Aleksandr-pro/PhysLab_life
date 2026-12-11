ALTER TABLE class_students ADD COLUMN join_code_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS class_students_join_code_hash_idx ON class_students(join_code_hash) WHERE join_code_hash IS NOT NULL;
