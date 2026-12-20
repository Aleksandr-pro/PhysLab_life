-- 0003_invites.sql — пригласительные коды для регистрации учителей
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS invite_codes (
  code        TEXT PRIMARY KEY,
  created_by  TEXT NOT NULL,             -- админ, создавший код
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at  TEXT,                      -- NULL = бессрочный
  used_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  used_at     TEXT,
  note        TEXT                       -- для кого (напр. "Учитель физики, Лицей №5")
);
CREATE INDEX IF NOT EXISTS invites_used_idx ON invite_codes(used_by);
