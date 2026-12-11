ALTER TABLE rooms ADD COLUMN teacher_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS rooms_teacher_account_idx ON rooms(teacher_account_id, created_at DESC);
