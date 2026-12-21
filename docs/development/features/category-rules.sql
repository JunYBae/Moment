-- Upgrade the v2 baseline, including the Outlook cache, in the caller's transaction.
CREATE TABLE category_rules (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK(length(trim(name))>0),
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
  targets_json TEXT NOT NULL CHECK(json_array_length(targets_json)>0),
  field TEXT NOT NULL CHECK(field IN ('title','note','location')),
  operator TEXT NOT NULL CHECK(operator IN ('contains','equals','starts_with','ends_with')),
  match_mode TEXT NOT NULL CHECK(match_mode IN ('any','all')),
  keywords_json TEXT NOT NULL CHECK(json_array_length(keywords_json)>0),
  exclude_keywords_json TEXT NOT NULL CHECK(json_type(exclude_keywords_json)='array'),
  case_sensitive INTEGER NOT NULL CHECK(case_sensitive IN (0,1)),
  extra_json TEXT NOT NULL CHECK(json_valid(extra_json))
);
CREATE INDEX category_rules_target ON category_rules(category_id);
ALTER TABLE events ADD COLUMN category_source TEXT NOT NULL DEFAULT 'default' CHECK(category_source IN ('default','manual','auto'));
ALTER TABLE events ADD COLUMN category_rule_id TEXT REFERENCES category_rules(id) ON DELETE SET NULL;
UPDATE events SET category_source='manual' WHERE category_id<>'violet';
CREATE TRIGGER reset_category_source BEFORE DELETE ON categories WHEN OLD.id <> 'violet'
BEGIN
  UPDATE events SET category_source='default',category_rule_id=NULL WHERE category_id=OLD.id;
  UPDATE event_exceptions SET patch_json=json_set(patch_json,'$.color','violet','$.categorySource','default','$.categoryRuleId',NULL)
    WHERE category_id=OLD.id;
  UPDATE outlook_settings SET category_source='default',category_rule_id=NULL WHERE category_id=OLD.id;
END;
