CREATE TABLE IF NOT EXISTS shortcut_groups (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, collapsed INTEGER NOT NULL CHECK(collapsed IN (0,1)),
  position INTEGER NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS shortcuts (
  id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES shortcut_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('url','file','folder')), target TEXT NOT NULL,
  icon TEXT NOT NULL, custom_icon TEXT, color TEXT NOT NULL, favorite INTEGER NOT NULL CHECK(favorite IN (0,1)),
  favorite_position INTEGER CHECK(favorite_position >= 0),
  position INTEGER NOT NULL, UNIQUE(group_id,position)
);
