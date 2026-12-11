PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS rooms (
  code TEXT PRIMARY KEY CHECK(length(code) = 6),
  title TEXT NOT NULL,
  lab_id TEXT NOT NULL DEFAULT 'density',
  teacher_name TEXT NOT NULL,
  teacher_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'closed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS participants (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  resume_token TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS participants_room_idx ON participants(room_code, joined_at);

CREATE TABLE IF NOT EXISTS lab_results (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  participant_id TEXT REFERENCES participants(id) ON DELETE SET NULL,
  lab_id TEXT NOT NULL,
  payload TEXT NOT NULL CHECK(json_valid(payload)),
  score REAL,
  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS results_room_idx ON lab_results(room_code, submitted_at);
