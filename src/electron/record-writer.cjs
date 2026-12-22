const {validGroups}=require('../renderer/features/shortcuts/shortcuts.mjs');
const { sourceOf } = require('../renderer/features/categories/rules.mjs');
const { keys, collections, metadata, blockTree } = require('./record-codec.cjs');

// Identifiers in these statements are constants from this module, never IPC data.
function recordWriter(db) {
  const statements = new Map();
  function query(sql) {
    if (!statements.has(sql)) statements.set(sql, db.prepare(sql));
    return statements.get(sql);
  }
  function put(table, identity, fields) {
    const columns = [...Object.keys(identity), ...Object.keys(fields)];
    const updates = Object.keys(fields);
    const sql = 'INSERT INTO ' + table + '(' + columns.join(',') + ') VALUES (' +
      columns.map(() => '?').join(',') + ') ON CONFLICT(' + Object.keys(identity).join(',') +
      ') DO UPDATE SET ' + updates.map(k => k + '=excluded.' + k).join(',') +
      ' WHERE ' + updates.map(k => k + ' IS NOT excluded.' + k).join(' OR ');
    query(sql).run(...Object.values(identity), ...Object.values(fields).map(v => v ?? null));
  }

  function writeDatabase({ id, database }) {
    if (!database) {
      query('DELETE FROM page_databases WHERE page_id=?').run(id);
      return;
    }
    const { view, properties, ...config } = database;
    put('page_databases', { page_id:id }, {
      extra_json:metadata(database, Object.keys(database)), view_kind:view, view_json:JSON.stringify(config),
    });
    const keep = new Set();
    for (const [position, prop] of properties.entries()) {
      if (keep.has(prop.id)) throw new Error('Duplicate property');
      keep.add(prop.id);
      put('properties', { database_id:id, id:prop.id }, {
        name:prop.name, kind:prop.type, position, options_json:JSON.stringify(prop.options),
        extra_json:metadata(prop, ['id','name','type','options']),
      });
    }
    for (const row of query('SELECT id FROM properties WHERE database_id=?').all(id)) {
      if (!keep.has(row.id)) query('DELETE FROM properties WHERE database_id=? AND id=?').run(id,row.id);
    }
  }

  function writeCells({ id, parentId, values }) {
    const keep = new Set();
    const previous = new Map(query('SELECT property_id,target_page_id FROM cells WHERE row_page_id=?')
      .all(id).map(row => [row.property_id,row.target_page_id]));
    for (const [property, value] of Object.entries(values ?? {})) {
      const prop = query('SELECT kind FROM properties WHERE database_id=? AND id=?').get(parentId ?? null,property);
      const relation = prop ? prop.kind === 'relation' : previous.get(property) === value;
      if ((relation || !prop) && value === '') continue;
      if (relation && !query('SELECT 1 FROM pages WHERE id=?').get(value)) continue;
      keep.add(property);
      put('cells', { row_page_id:id, property_id:property }, {
        database_id:prop ? parentId : null,
        value_text:!relation && typeof value === 'string' ? value : null,
        value_bool:typeof value === 'boolean' ? Number(value) : null,
        target_page_id:relation ? value : null,
      });
    }
    for (const property of previous.keys()) {
      if (!keep.has(property)) query('DELETE FROM cells WHERE row_page_id=? AND property_id=?').run(id,property);
    }
  }

  function writeBlocks(id, header, changes) {
    if (!changes.size) {
      const order = header.blocks ?? [];
      const current = query('SELECT id FROM blocks WHERE page_id=? AND parent_block_id IS NULL ORDER BY position').all(id);
      if (current.length === order.length && current.every((row,i)=>row.id === order[i])) return;
    }
    const existing = query('SELECT * FROM blocks WHERE page_id=? ORDER BY position').all(id);
    const roots = blockTree(existing);
    for (const [key, value] of changes) {
      if (value === null) roots.delete(key);
      else roots.set(key, value);
    }
    const order = header ? header.blocks ?? [] : [...roots.keys()];
    if (roots.size !== order.length) throw new Error('Incomplete block order');
    const seen = new Set();
    function write(block, parent, position) {
      if (!block || seen.has(block.id)) throw new Error('Invalid block tree');
      seen.add(block.id);
      put('blocks', { page_id:id, id:block.id }, {
        parent_block_id:parent, position, kind:block.type,
        content_json:metadata(block,['id','type','children']),
      });
      for (const [i, child] of (block.children ?? []).entries()) write(child,block.id,i);
    }
    order.forEach((key, i) => write(roots.get(key),null,i));
    for (const row of existing) {
      if (!seen.has(row.id)) query('DELETE FROM blocks WHERE page_id=? AND id=?').run(id,row.id);
    }
  }

  function writeEvent(e, position) {
    const rule = e.recurrence;
    if (!rule) query('DELETE FROM recurrence_rules WHERE event_id=?').run(e.id);
    else query('UPDATE recurrence_rules SET until_date=NULL WHERE event_id=? AND until_date<?').run(e.id,e.date ?? null);
    const page = e.pageId && query('SELECT 1 FROM pages WHERE id=?').get(e.pageId) ? e.pageId : null;
    const block = page && e.blockId && query('SELECT 1 FROM blocks WHERE page_id=? AND id=?').get(page,e.blockId);
    put('events', { id:e.id }, {
      category_source:sourceOf(e), category_rule_id:e.categoryRuleId,
      title:e.title, position, category_id:e.color || 'violet', event_date:e.date, end_date:e.endDate || null,
      start_time:e.start || null, end_time:e.end || null, all_day:Number(!!e.allDay),
      due:e.due || null, done:Number(!!e.done), priority:e.priority, lead:e.lead, note:e.note,
      link:e.link, page_id:page, block_id:block ? e.blockId : null,
      extra_json:metadata(e,['categorySource','categoryRuleId','id','title','color','date','endDate','start','end','allDay','due','done',
        'priority','lead','note','link','pageId','blockId','recurrence','exceptions'],e.exceptions),
    });
    if (rule) put('recurrence_rules',{event_id:e.id},{
      unit:rule.unit, step:rule.interval ?? 1, until_date:rule.until || null, weekdays_json:JSON.stringify(rule.weekdays),
      extra_json:metadata(rule,['unit','interval','until','weekdays']),
    });
  }

  return function write(changes) {
    const orders = new Map();
    const headers = new Map([...collections.keys()].map(k => [k,new Map()]));
    const blocks = new Map();
    const exceptions = [];
    for (const [key,value] of changes) {
      const fields = JSON.parse(key);
      if (!Array.isArray(fields) || !fields.length || fields.some(v => typeof v !== 'string') ||
          !fields[0].startsWith('moment.') || (value !== null && typeof value !== 'string')) {
        throw new TypeError('Invalid record');
      }
      const [group,id,kind,child] = fields;
      if (fields.length===1 && group===keys.shortcuts) {
        const groups=JSON.parse(value);
        if (value!==null && !validGroups(groups)) throw new TypeError('Invalid shortcuts');
        query('DELETE FROM shortcut_groups').run();
        groups?.forEach(({id,name,collapsed,items},position)=>{
          put('shortcut_groups',{id},{name,collapsed:Number(collapsed),position});
          items.forEach(({id:itemId,name,type,target,icon,color,favorite,customIcon,favoritePosition},position)=>{
            put('shortcuts',{id:itemId},{group_id:id,name,type,target,icon,color,favorite:Number(favorite),custom_icon:customIcon ?? null,favorite_position:favoritePosition ?? null,position});
          });
        });
      } else if (fields.length === 1) {
        if (value === null) query('DELETE FROM settings WHERE key=?').run(group);
        else put('settings',{key:group},{value:collections.has(group) ? '[]' : value});
        if (collections.has(group)) {
          const order = value === null ? [] : JSON.parse(value);
          if (!Array.isArray(order) || order.some(k=>typeof k !== 'string') || new Set(order).size !== order.length)
            throw new TypeError('Invalid collection order');
          orders.set(group,new Map(order.map((key,i)=>[key,i])));
        }
      } else if (fields.length === 2 && collections.has(group)) {
        const item = JSON.parse(value);
        if (value !== null && item?.id !== id) throw new TypeError('Invalid record ID');
        headers.get(group).set(id,item);
      } else if (fields.length === 4 && group === keys.notionPages && kind === 'blocks') {
        const item = JSON.parse(value);
        if (value !== null && item?.id !== child) throw new TypeError('Invalid block ID');
        if (!blocks.has(id)) blocks.set(id,new Map());
        blocks.get(id).set(child,item);
      } else if (fields.length === 4 && group === keys.events && kind === 'exceptions') {
        exceptions.push([id,child,value]);
      } else throw new TypeError('Invalid record path');
    }

    function each(group, callback) {
      const table = collections.get(group);
      for (const [id,item] of headers.get(group)) {
        if (!item) continue;
        const position = orders.get(group)?.get(id) ??
          query('SELECT position FROM '+table+' WHERE id=?').get(id)?.position;
        if (position === undefined) throw new Error('Missing record order');
        callback(item,position);
      }
    }

    each(keys.categories,(c,position)=>put('categories',{id:c.id},{
      name:c.name, color:c.color, shape:c.shape, position, extra_json:metadata(c,['id','name','color','shape']),
    }));
    each(keys.rules,(r,position)=>put('category_rules',{id:r.id},{
      name:r.name,position,category_id:r.categoryId,enabled:Number(r.enabled),targets_json:JSON.stringify(r.targets),
      field:r.field,operator:r.operator,match_mode:r.matchMode,keywords_json:JSON.stringify(r.keywords),
      exclude_keywords_json:JSON.stringify(r.excludeKeywords),case_sensitive:Number(r.caseSensitive),
      extra_json:metadata(r,['id','name','categoryId','enabled','targets','field','operator','matchMode','keywords','excludeKeywords','caseSensitive']),
    }));
    const pages = headers.get(keys.notionPages);
    // Break old parent paths first when a single undo rearranges several levels.
    for (const p of pages.values()) if (p) {
      query('UPDATE pages SET parent_id=NULL WHERE id=? AND parent_id IS NOT ?').run(p.id,p.parentId ?? null);
      // A detached v1 value only carries its primitive type. Rebind strings
      // against the destination schema in writeCells, after the owner exists.
      if (p.parentId) query(`
        DELETE FROM cells WHERE row_page_id=? AND database_id IS NULL AND value_text IS NOT NULL
        AND property_id IN (SELECT id FROM properties WHERE database_id=? AND kind='relation')
      `).run(p.id,p.parentId);
    }
    each(keys.notionPages,(p,position)=>put('pages',{id:p.id},{
      parent_id:p.parentId, title:p.title, favorite:Number(!!p.favorite), trashed:Number(!!p.trashed),
      updated_at:p.updatedAt, position, extra_json:metadata(p,['id','parentId','title','favorite','trashed',
        'updatedAt','database','blocks','values'],Object.entries(p.values ?? {}).map(([key,value]) =>
          value === '' ? [key] : key)),
    }));
    for (const page of pages.values()) if (page) writeDatabase(page);
    for (const page of pages.values()) if (page) writeCells(page);
    for (const id of new Set([...pages.keys(), ...blocks.keys()])) {
      if (pages.get(id) !== null) writeBlocks(id,pages.get(id),blocks.get(id) ?? new Map());
    }
    each(keys.events,writeEvent);
    for (const [id,date,value] of exceptions) {
      if (value === null) query('DELETE FROM event_exceptions WHERE event_id=? AND original_date=?').run(id,date);
      else put('event_exceptions',{event_id:id,original_date:date},{patch_json:value});
    }
    for (const [group,table] of collections) {
      for (const [id,item] of headers.get(group)) {
        if (item === null && !(table === 'categories' && id === 'violet'))
          query('DELETE FROM '+table+' WHERE id=?').run(id);
      }
      const order = orders.get(group);
      if (!order) continue;
      for (const [id,i] of order) {
        query('UPDATE '+table+' SET position=? WHERE id=? AND position<>?').run(i,id,i);
      }
      const present = query('SELECT id FROM '+table).all();
      if (table === 'categories' && !order.size && present.length === 1 && present[0].id === 'violet') continue;
      if (present.length !== order.size || present.some(r=>!order.has(r.id))) throw new Error('Incomplete collection');
    }
  };
}

module.exports = { recordWriter };
