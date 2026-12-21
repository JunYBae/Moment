-- Moment v2. records.cjs owns the transaction and user_version.
PRAGMA foreign_keys = ON;

CREATE TABLE categories (
  extra_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(extra_json)),
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  shape TEXT,
  position INTEGER NOT NULL
) STRICT;

CREATE TRIGGER protect_default_delete BEFORE DELETE ON categories WHEN OLD.id='violet'
BEGIN
  SELECT RAISE(ABORT, 'cannot delete default category');
END;
CREATE TRIGGER protect_default_id BEFORE UPDATE OF id ON categories
WHEN OLD.id='violet' AND NEW.id<>OLD.id
BEGIN
  SELECT RAISE(ABORT, 'cannot rename default category id');
END;

CREATE TABLE pages (
  extra_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(extra_json)),
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES pages(id) DEFERRABLE INITIALLY DEFERRED,
  title TEXT NOT NULL,
  position INTEGER NOT NULL,
  favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0,1)),
  trashed INTEGER NOT NULL DEFAULT 0 CHECK (trashed IN (0,1)),
  updated_at TEXT,
  CHECK (parent_id IS NULL OR parent_id <> id),
  UNIQUE (parent_id, id)
) STRICT;
CREATE INDEX pages_tree ON pages(parent_id, trashed, position);

CREATE TRIGGER pages_cycle_insert AFTER INSERT ON pages
WHEN NEW.parent_id IS NOT NULL
BEGIN
  WITH RECURSIVE ancestors(id) AS (
    SELECT NEW.parent_id
    UNION ALL
    SELECT item.parent_id FROM pages item JOIN ancestors a ON item.id=a.id
    WHERE item.parent_id IS NOT NULL
  )
  SELECT RAISE(ABORT, 'pages cycle') FROM ancestors WHERE id=NEW.id LIMIT 1;
END;
CREATE TRIGGER pages_cycle_update AFTER UPDATE OF id, parent_id ON pages
WHEN NEW.parent_id IS NOT NULL
BEGIN
  WITH RECURSIVE ancestors(id) AS (
    SELECT NEW.parent_id
    UNION ALL
    SELECT item.parent_id FROM pages item JOIN ancestors a ON item.id=a.id
    WHERE item.parent_id IS NOT NULL
  )
  SELECT RAISE(ABORT, 'pages cycle') FROM ancestors WHERE id=NEW.id LIMIT 1;
END;

CREATE TABLE blocks (
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  parent_block_id TEXT,
  position INTEGER NOT NULL,
  kind TEXT NOT NULL,
  content_json TEXT NOT NULL CHECK (json_valid(content_json)),
  PRIMARY KEY (page_id, id),
  CHECK (parent_block_id IS NULL OR parent_block_id <> id),
  FOREIGN KEY (page_id, parent_block_id) REFERENCES blocks(page_id, id)
    DEFERRABLE INITIALLY DEFERRED
) STRICT, WITHOUT ROWID;
CREATE INDEX blocks_tree ON blocks(page_id, parent_block_id, position);
CREATE INDEX IF NOT EXISTS blocks_page_links ON blocks(kind) WHERE kind IN ('workspacePage','page');

CREATE TRIGGER blocks_cycle_insert AFTER INSERT ON blocks
WHEN NEW.parent_block_id IS NOT NULL
BEGIN
  WITH RECURSIVE ancestors(id) AS (
    SELECT NEW.parent_block_id
    UNION ALL
    SELECT item.parent_block_id FROM blocks item JOIN ancestors a ON item.id=a.id AND item.page_id=NEW.page_id
    WHERE item.parent_block_id IS NOT NULL
  )
  SELECT RAISE(ABORT, 'blocks cycle') FROM ancestors WHERE id=NEW.id LIMIT 1;
END;
CREATE TRIGGER blocks_cycle_update AFTER UPDATE OF page_id, id, parent_block_id ON blocks
WHEN NEW.parent_block_id IS NOT NULL
BEGIN
  WITH RECURSIVE ancestors(id) AS (
    SELECT NEW.parent_block_id
    UNION ALL
    SELECT item.parent_block_id FROM blocks item JOIN ancestors a ON item.id=a.id AND item.page_id=NEW.page_id
    WHERE item.parent_block_id IS NOT NULL
  )
  SELECT RAISE(ABORT, 'blocks cycle') FROM ancestors WHERE id=NEW.id LIMIT 1;
END;

CREATE TABLE events (
  extra_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(extra_json)),
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  position INTEGER NOT NULL,
  category_id TEXT NOT NULL DEFAULT 'violet' REFERENCES categories(id) ON DELETE SET DEFAULT,
  event_date TEXT CHECK (event_date IS NULL OR
    (length(event_date)=10 AND event_date >= '1000-01-01' AND date(event_date, '+0 days') IS event_date)),
  end_date TEXT CHECK (end_date IS NULL OR
    (length(end_date)=10 AND end_date >= '1000-01-01' AND date(end_date, '+0 days') IS end_date)),
  all_day INTEGER NOT NULL DEFAULT 0 CHECK (all_day IN (0,1)),
  start_time TEXT CHECK (start_time IS NULL OR (start_time GLOB '[0-2][0-9]:[0-5][0-9]' AND start_time < '24:00')),
  end_time TEXT CHECK (end_time IS NULL OR (end_time GLOB '[0-2][0-9]:[0-5][0-9]' AND end_time < '24:00')),
  due TEXT CHECK (due IS NULL OR
    (length(due)=10 AND due >= '1000-01-01' AND date(due, '+0 days') IS due)),
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
  priority TEXT,
  lead INTEGER CHECK (lead BETWEEN -1 AND 1440),
  note TEXT,
  link TEXT,
  page_id TEXT REFERENCES pages(id) ON DELETE SET NULL,
  block_id TEXT,
  CHECK (block_id IS NULL OR page_id IS NOT NULL),
  FOREIGN KEY (page_id, block_id) REFERENCES blocks(page_id, id)
    DEFERRABLE INITIALLY DEFERRED,
  CHECK ((event_date IS NULL AND end_date IS NULL AND start_time IS NULL AND end_time IS NULL) OR
    (event_date IS NOT NULL AND all_day = 1 AND start_time IS NULL AND end_time IS NULL AND (end_date IS NULL OR end_date >= event_date)) OR
    (event_date IS NOT NULL AND end_date IS NULL AND all_day = 0 AND start_time IS NOT NULL AND end_time IS NOT NULL AND start_time < end_time))
) STRICT;
CREATE INDEX events_calendar ON events(event_date, start_time) WHERE event_date IS NOT NULL;
CREATE INDEX events_tasks ON events(done, due, position) WHERE event_date IS NULL;
CREATE INDEX events_category ON events(category_id, event_date);
CREATE INDEX events_link ON events(page_id, block_id);

CREATE TABLE recurrence_rules (
  extra_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(extra_json)),
  event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  unit TEXT NOT NULL CHECK (unit IN ('day','week','month','year')),
  step INTEGER NOT NULL DEFAULT 1 CHECK (step >= 1),
  until_date TEXT CHECK (until_date IS NULL OR
    (length(until_date)=10 AND until_date >= '1000-01-01' AND date(until_date, '+0 days') IS until_date)),
  weekdays_json TEXT CHECK (json_valid(weekdays_json) AND json_type(weekdays_json)='array')
) STRICT;
CREATE TRIGGER rule_insert BEFORE INSERT ON recurrence_rules
BEGIN
  SELECT RAISE(ABORT, 'invalid series dates') FROM events
    WHERE id=NEW.event_id AND (event_date IS NULL OR NEW.until_date < event_date);
  SELECT RAISE(ABORT, 'invalid weekday') FROM json_each(NEW.weekdays_json)
    WHERE type <> 'integer' OR value NOT BETWEEN 0 AND 6;
END;
CREATE TRIGGER rule_update BEFORE UPDATE ON recurrence_rules
BEGIN
  SELECT RAISE(ABORT, 'invalid series dates') FROM events
    WHERE id=NEW.event_id AND (event_date IS NULL OR NEW.until_date < event_date);
  SELECT RAISE(ABORT, 'invalid weekday') FROM json_each(NEW.weekdays_json)
    WHERE type <> 'integer' OR value NOT BETWEEN 0 AND 6;
END;
CREATE TRIGGER series_date BEFORE UPDATE OF event_date ON events
BEGIN
  SELECT RAISE(ABORT, 'invalid series dates') FROM recurrence_rules
    WHERE event_id=OLD.id AND (NEW.event_date IS NULL OR NEW.event_date > until_date);
END;

CREATE TABLE event_exceptions (
  event_id TEXT NOT NULL REFERENCES recurrence_rules(event_id) ON DELETE CASCADE,
  original_date TEXT NOT NULL CHECK (
    length(original_date)=10 AND original_date >= '1000-01-01' AND date(original_date, '+0 days') IS original_date),
  patch_json TEXT NOT NULL CHECK (json_valid(patch_json) AND json_type(patch_json)='object'),
  -- Derived links keep absent vs explicit null intact in the original patch.
  category_id TEXT GENERATED ALWAYS AS (json_extract(patch_json,'$.color')) REFERENCES categories(id),
  page_id TEXT GENERATED ALWAYS AS (nullif(json_extract(patch_json,'$.pageId'),'')) REFERENCES pages(id),
  block_id TEXT GENERATED ALWAYS AS (nullif(json_extract(patch_json,'$.blockId'),'')),
  CHECK (block_id IS NULL OR page_id IS NOT NULL),
  CHECK (json_extract(patch_json,'$.date') IS NULL OR (
    length(json_extract(patch_json,'$.date'))=10 AND json_extract(patch_json,'$.date') >= '1000-01-01'
    AND date(json_extract(patch_json,'$.date'), '+0 days') IS json_extract(patch_json,'$.date'))),
  FOREIGN KEY (page_id, block_id) REFERENCES blocks(page_id, id),
  PRIMARY KEY (event_id, original_date)
) STRICT, WITHOUT ROWID;

CREATE INDEX exceptions_category ON event_exceptions(category_id) WHERE category_id IS NOT NULL;
CREATE INDEX exceptions_link ON event_exceptions(page_id, block_id) WHERE page_id IS NOT NULL;

CREATE TRIGGER category_unlink BEFORE DELETE ON categories WHEN OLD.id <> 'violet'
BEGIN
  UPDATE event_exceptions SET patch_json=json_set(patch_json,'$.color','violet')
    WHERE category_id=OLD.id;
END;
CREATE TRIGGER page_unlink BEFORE DELETE ON pages
BEGIN
  UPDATE events SET block_id=NULL, page_id=NULL WHERE page_id=OLD.id;
  UPDATE event_exceptions SET patch_json=json_set(patch_json,'$.pageId',NULL,'$.blockId',NULL)
    WHERE page_id=OLD.id;
END;
CREATE TRIGGER block_unlink BEFORE DELETE ON blocks
BEGIN
  UPDATE events SET block_id=NULL WHERE page_id=OLD.page_id AND block_id=OLD.id;
  UPDATE event_exceptions SET patch_json=json_set(patch_json,'$.blockId',NULL)
    WHERE page_id=OLD.page_id AND block_id=OLD.id;
END;

CREATE TABLE page_databases (
  extra_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(extra_json)),
  page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
  view_kind TEXT NOT NULL,
  view_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(view_json) AND json_type(view_json)='object'),
  sort_property_id TEXT GENERATED ALWAYS AS (nullif(nullif(json_extract(view_json,'$.sortBy'),''),'title')),
  FOREIGN KEY (page_id, sort_property_id) REFERENCES properties(database_id, id)
    DEFERRABLE INITIALLY DEFERRED
) STRICT;
CREATE TABLE properties (
  extra_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(extra_json)),
  database_id TEXT NOT NULL REFERENCES page_databases(page_id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  position INTEGER NOT NULL,
  options_json TEXT CHECK (json_valid(options_json) AND json_type(options_json)='array'),
  storage_class TEXT GENERATED ALWAYS AS (
    CASE kind WHEN 'checkbox' THEN 'bool' WHEN 'relation' THEN 'ref' ELSE 'text' END
  ),
  PRIMARY KEY (database_id, id),
  UNIQUE (database_id, id, storage_class)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER clear_sort BEFORE DELETE ON properties
BEGIN
  UPDATE page_databases SET view_json=json_set(view_json,'$.sortBy','','$.descending',json('false'))
    WHERE page_id=OLD.database_id AND sort_property_id=OLD.id;
END;

CREATE TABLE cells (
  -- A null database_id retains a page value outside its original database.
  database_id TEXT,
  row_page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL,
  value_text TEXT,
  value_bool INTEGER CHECK (value_bool IN (0,1)),
  target_page_id TEXT REFERENCES pages(id) ON DELETE CASCADE,
  storage_class TEXT GENERATED ALWAYS AS (
    CASE WHEN value_bool IS NOT NULL THEN 'bool' WHEN target_page_id IS NOT NULL THEN 'ref' ELSE 'text' END
  ),
  PRIMARY KEY (row_page_id, property_id),
  FOREIGN KEY (database_id, row_page_id) REFERENCES pages(parent_id, id) ON DELETE CASCADE,
  FOREIGN KEY (database_id, property_id, storage_class)
    REFERENCES properties(database_id, id, storage_class) ON DELETE CASCADE,
  CHECK ((value_text IS NOT NULL) + (value_bool IS NOT NULL) + (target_page_id IS NOT NULL) = 1)
) STRICT, WITHOUT ROWID;
CREATE INDEX cells_parent ON cells(database_id,row_page_id);
CREATE INDEX cells_filter ON cells(database_id, property_id, value_text, row_page_id);
CREATE INDEX cells_target ON cells(target_page_id) WHERE target_page_id IS NOT NULL;

-- Values keep their row identity when moved. An incompatible match fails
-- through the composite storage_class FK and rolls back the whole move.
CREATE TRIGGER move_row AFTER UPDATE OF parent_id ON pages
WHEN OLD.parent_id IS NOT NEW.parent_id
BEGIN
  UPDATE cells SET database_id=(
    SELECT database_id FROM properties WHERE database_id=NEW.parent_id AND id=cells.property_id
  ) WHERE row_page_id=NEW.id;
END;

CREATE TRIGGER restore_property AFTER INSERT ON properties
BEGIN
  UPDATE cells SET database_id=NEW.database_id WHERE database_id IS NULL
    AND property_id=NEW.id AND row_page_id IN (SELECT id FROM pages WHERE parent_id=NEW.database_id);
END;

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT, WITHOUT ROWID;
