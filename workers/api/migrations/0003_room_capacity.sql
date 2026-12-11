ALTER TABLE rooms ADD COLUMN participant_count INTEGER NOT NULL DEFAULT 0 CHECK(participant_count BETWEEN 0 AND 100);
UPDATE rooms SET participant_count = (
  SELECT COUNT(*) FROM participants
  WHERE participants.room_code = rooms.code AND participants.status = 'active'
);
