// Keep the wire format stable for the renderer and exported .moment files.
// Store only extension fields and field order alongside the relational columns.
// Object order matters for byte-for-byte comparisons of older backup strings.
const { STORAGE_KEYS: keys } = require('../renderer/shared/storageKeys.mjs');
const collections = new Map([[keys.rules, 'category_rules'], [keys.categories, 'categories'], [keys.notionPages, 'pages'], [keys.events, 'events']]);
const pathKey = (...fields) => JSON.stringify(fields);

function metadata(item, fields, order) {
  const extra = Object.fromEntries(Object.entries(item).filter(([key, value]) =>
    !fields.includes(key) || value === null || value === ''));
  return JSON.stringify({ fields: Object.keys(item), extra, order });
}

function unpack(row, values) {
  const { fields, extra } = JSON.parse(row.extra_json);
  if (!fields) return values;
  return Object.fromEntries(fields.map(key => [key, Object.hasOwn(extra, key) ? extra[key] : values[key]]));
}

function ordered(row, entries) {
  const { order = [] } = JSON.parse(row.extra_json);
  const result = new Map();
  for (const field of order) {
    // A cleared relation is an empty string in v1, but has no active FK.
    const key = Array.isArray(field) ? field[0] : field;
    if (entries.has(key)) result.set(key, entries.get(key));
    else if (Array.isArray(field)) result.set(key,'');
  }
  for (const [key, value] of entries) result.set(key, value);
  return result;
}

function blockTree(rows) {
  const nodes = new Map();
  const roots = new Map();
  for (const row of rows) {
    const { fields, extra } = JSON.parse(row.content_json);
    const values = { id: row.id, type: row.kind, children: [], ...extra };
    nodes.set(row.id, fields ? Object.fromEntries(fields.map(key => [key, values[key]])) : values);
  }
  for (const row of rows) {
    const node = nodes.get(row.id);
    if (row.parent_block_id === null) roots.set(row.id, node);
    else nodes.get(row.parent_block_id).children.push(node);
  }
  return roots;
}

function group(rows, key) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row[key])) groups.set(row[key], []);
    groups.get(row[key]).push(row);
  }
  return groups;
}

function readRows(db, indexOnly = false) {
  const all = sql => db.prepare(sql).all();
  const rows = new Map(all('SELECT * FROM settings').map(r => [pathKey(r.key), r.value]));
  const groups=new Map(all('SELECT * FROM shortcut_groups ORDER BY position')
    .map(({id,name,collapsed})=>[id,{id,name,collapsed:!!collapsed,items:[]}]));
  if (groups.size) {
    for (const {id,group_id,name,type,target,icon,color,favorite,custom_icon,favorite_position} of all('SELECT * FROM shortcuts ORDER BY group_id,position')) {
      groups.get(group_id).items.push({id,name,type,target,icon,color,favorite:!!favorite,...(custom_icon===null?{}:{customIcon:custom_icon}),...(favorite_position===null?{}:{favoritePosition:favorite_position})});
    }
    rows.set(pathKey(keys.shortcuts),JSON.stringify([...groups.values()]));
  }
  const readCollection = (key, decode) => {
    if (!rows.has(pathKey(key))) return;
    const ids = [];
    const columns = indexOnly && key === keys.notionPages
      ? "id,parent_id,title,favorite,trashed,updated_at,json_replace(extra_json,'$.extra.body','') AS extra_json"
      : '*';
    for (const row of all('SELECT ' + columns + ' FROM ' + collections.get(key) + ' ORDER BY position')) {
      ids.push(row.id);
      rows.set(pathKey(key, row.id), JSON.stringify(decode(row)));
    }
    rows.set(pathKey(key), JSON.stringify(ids));
  };

  readCollection(keys.rules,r=>unpack(r,{
    id:r.id,name:r.name,categoryId:r.category_id,enabled:!!r.enabled,targets:JSON.parse(r.targets_json),
    field:r.field,operator:r.operator,matchMode:r.match_mode,keywords:JSON.parse(r.keywords_json),
    excludeKeywords:JSON.parse(r.exclude_keywords_json),caseSensitive:!!r.case_sensitive,
  }));
  readCollection(keys.categories, r => unpack(r, { id:r.id, name:r.name, color:r.color, shape:r.shape }));
  const blocks = indexOnly ? new Map() : group(all('SELECT * FROM blocks ORDER BY page_id,position'), 'page_id');
  const views = new Map(all('SELECT * FROM page_databases').map(r => [r.page_id,r]));
  const properties = group(all('SELECT * FROM properties ORDER BY database_id,position'), 'database_id');
  const cells = group(all('SELECT * FROM cells'), 'row_page_id');
  readCollection(keys.notionPages, r => {
    const roots = blockTree(blocks.get(r.id) ?? []);
    for (const [id, block] of roots) rows.set(pathKey(keys.notionPages,r.id,'blocks',id), JSON.stringify(block));
    const view = views.get(r.id);
    const database = view && unpack(view, {
      view: view.view_kind, ...JSON.parse(view.view_json),
      properties: (properties.get(r.id) ?? []).map(p => unpack(p, {
        id:p.id, type:p.kind, name:p.name, options:JSON.parse(p.options_json),
      })),
    });
    const values = new Map((cells.get(r.id) ?? []).map(c => [c.property_id,
      c.value_bool !== null ? Boolean(c.value_bool) : c.target_page_id ?? c.value_text]));
    return unpack(r, {
      id:r.id, parentId:r.parent_id, title:r.title, favorite:Boolean(r.favorite), trashed:Boolean(r.trashed),
      updatedAt:r.updated_at, blocks:[...roots.keys()], database, values:Object.fromEntries(ordered(r,values)),
    });
  });

  const rules = new Map(all('SELECT * FROM recurrence_rules').map(r => [r.event_id,r]));
  const exceptions = group(all('SELECT * FROM event_exceptions'), 'event_id');
  readCollection(keys.events, r => {
    const rule = rules.get(r.id);
    const patches = ordered(r, new Map((exceptions.get(r.id) ?? []).map(p => [p.original_date,p.patch_json])));
    for (const [date, patch] of patches) rows.set(pathKey(keys.events,r.id,'exceptions',date), patch);
    return unpack(r, {
      id:r.id, title:r.title, color:r.category_id, categorySource:r.category_source, categoryRuleId:r.category_rule_id, date:r.event_date, endDate:r.end_date,
      start:r.start_time, end:r.end_time, allDay:Boolean(r.all_day), due:r.due, done:Boolean(r.done),
      priority:r.priority, lead:r.lead, note:r.note, link:r.link, pageId:r.page_id, blockId:r.block_id,
      recurrence:rule && unpack(rule, {
        unit:rule.unit, interval:rule.step, until:rule.until_date, weekdays:JSON.parse(rule.weekdays_json),
      }),
      exceptions:[...patches.keys()],
    });
  });
  return [...rows];
}

module.exports = { keys, collections, pathKey, metadata, blockTree, readRows };
