-- Security and lifecycle additions. Legacy plaintext token columns remain for migration
-- compatibility, but all new tokens are stored only as SHA-256 hashes.
ALTER TABLE rooms ADD COLUMN teacher_token_hash TEXT;
ALTER TABLE rooms ADD COLUMN expires_at TEXT;
ALTER TABLE rooms ADD COLUMN closed_at TEXT;
ALTER TABLE rooms ADD COLUMN updated_at TEXT;
ALTER TABLE participants ADD COLUMN resume_token_hash TEXT;
ALTER TABLE participants ADD COLUMN last_seen_at TEXT;
ALTER TABLE participants ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'left'));

-- Rooms created by the prototype used plaintext bearer credentials. Revoke those
-- legacy rooms and erase their old token material instead of continuing to trust it.
UPDATE rooms SET status = 'closed', teacher_token = '', closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE teacher_token_hash IS NULL AND teacher_token <> '';
UPDATE participants SET resume_token = '', status = 'left'
  WHERE resume_token_hash IS NULL AND resume_token <> '';
UPDATE rooms SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

CREATE UNIQUE INDEX IF NOT EXISTS participants_room_resume_hash_idx
  ON participants(room_code, resume_token_hash) WHERE resume_token_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS rooms_expiry_idx ON rooms(status, expires_at);

CREATE TABLE IF NOT EXISTS websocket_tickets (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  participant_id TEXT REFERENCES participants(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('teacher', 'student')),
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS websocket_tickets_expiry_idx ON websocket_tickets(expires_at);

CREATE TABLE IF NOT EXISTS room_events (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  actor_role TEXT NOT NULL CHECK(actor_role IN ('teacher', 'student', 'system')),
  actor_id TEXT,
  event_type TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(payload)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS room_events_room_idx ON room_events(room_code, created_at);

-- Give pre-existing rooms a bounded lifetime; legacy rooms are closed above.
UPDATE rooms SET expires_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+8 hours') WHERE expires_at IS NULL AND status = 'active';
