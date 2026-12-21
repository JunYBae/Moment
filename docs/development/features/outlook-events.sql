-- Outlook data never enters the renderer's backup collections.
CREATE TABLE IF NOT EXISTS outlook_calendars (
  id INTEGER PRIMARY KEY,
  store_id TEXT NOT NULL CHECK(length(store_id)>0),
  folder_id TEXT NOT NULL CHECK(length(folder_id)>0),
  name TEXT NOT NULL DEFAULT '',
  account TEXT NOT NULL DEFAULT '',
  last_sync_at INTEGER NOT NULL DEFAULT 0,
  sync_interval INTEGER NOT NULL DEFAULT 5 CHECK(sync_interval IN (0,5,15,30,60)),
  UNIQUE(store_id,folder_id)
) STRICT;

CREATE TABLE IF NOT EXISTS outlook_events (
  id TEXT PRIMARY KEY,
  calendar_id INTEGER NOT NULL REFERENCES outlook_calendars(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL CHECK(length(entry_id)>0),
  global_id TEXT,
  title TEXT NOT NULL,
  location TEXT,
  event_date TEXT NOT NULL CHECK(length(event_date)=10 AND date(event_date,'+0 days') IS event_date),
  end_date TEXT NOT NULL CHECK(length(end_date)=10 AND date(end_date,'+0 days') IS end_date AND end_date>=event_date),
  all_day INTEGER NOT NULL CHECK(all_day IN (0,1)),
  start_time TEXT,
  end_time TEXT,
  recurrence_json TEXT CHECK(json_valid(recurrence_json) AND json_type(recurrence_json)='object'),
  exceptions_json TEXT CHECK(json_valid(exceptions_json) AND json_type(exceptions_json)='object'),
  source_recurrence_json TEXT CHECK(json_valid(source_recurrence_json) AND json_type(source_recurrence_json)='object'),
  modified_at TEXT,
  synced_at INTEGER NOT NULL CHECK(synced_at>=0),
  UNIQUE(calendar_id,entry_id),
  CHECK((all_day=1 AND start_time IS NULL AND end_time IS NULL) OR
    (all_day=0 AND start_time IS NOT NULL AND end_time IS NOT NULL AND
     start_time GLOB '[0-2][0-9]:[0-5][0-9]' AND start_time<'24:00' AND
     end_time GLOB '[0-2][0-9]:[0-5][0-9]' AND end_time<'24:00' AND
     (event_date<end_date OR start_time<=end_time)))
) STRICT;
CREATE INDEX IF NOT EXISTS outlook_dates ON outlook_events(event_date,end_date);

CREATE TABLE IF NOT EXISTS outlook_settings (
  event_id TEXT PRIMARY KEY REFERENCES outlook_events(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  page_id TEXT REFERENCES pages(id) ON DELETE SET NULL,
  note TEXT, link TEXT, priority TEXT, due TEXT,
  lead INTEGER NOT NULL DEFAULT -1 CHECK(lead BETWEEN -1 AND 1440),
  done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1))
) STRICT;

CREATE TABLE IF NOT EXISTS outlook_occurrences (
  event_id TEXT NOT NULL REFERENCES outlook_events(id) ON DELETE CASCADE,
  original_date TEXT NOT NULL CHECK(length(original_date)=10 AND date(original_date,'+0 days') IS original_date),
  completed_at INTEGER NOT NULL,
  PRIMARY KEY(event_id,original_date)
) STRICT;
