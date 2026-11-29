ALTER TABLE users ADD COLUMN created_by TEXT REFERENCES users(id);
ALTER TABLE users ADD COLUMN updated_by TEXT REFERENCES users(id);
ALTER TABLE parties ADD COLUMN created_by TEXT REFERENCES users(id);
ALTER TABLE parties ADD COLUMN updated_by TEXT REFERENCES users(id);
ALTER TABLE qualities ADD COLUMN created_by TEXT REFERENCES users(id);
ALTER TABLE qualities ADD COLUMN updated_by TEXT REFERENCES users(id);

UPDATE users
SET created_by = CASE
  WHEN role = 'admin' THEN id
  ELSE (SELECT id FROM users WHERE role = 'admin' AND active = 1 ORDER BY created_at LIMIT 1)
END,
updated_by = CASE
  WHEN role = 'admin' THEN id
  ELSE (SELECT id FROM users WHERE role = 'admin' AND active = 1 ORDER BY created_at LIMIT 1)
END;

UPDATE parties
SET created_by = (SELECT id FROM users WHERE role = 'admin' AND active = 1 ORDER BY created_at LIMIT 1),
    updated_by = (SELECT id FROM users WHERE role = 'admin' AND active = 1 ORDER BY created_at LIMIT 1);
UPDATE qualities
SET created_by = (SELECT id FROM users WHERE role = 'admin' AND active = 1 ORDER BY created_at LIMIT 1),
    updated_by = (SELECT id FROM users WHERE role = 'admin' AND active = 1 ORDER BY created_at LIMIT 1);

PRAGMA user_version = 3;
