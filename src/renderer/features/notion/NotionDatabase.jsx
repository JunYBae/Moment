import { t, locale, getLanguage } from '../../shared/i18n.mjs';
import { ask } from '../../components/NoticeDialog.jsx';
import { PageIcon } from './PageIcon.jsx';
import { createContext, memo, useContext, useMemo, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { keyOf, shift } from '../../shared/date.mjs';
import { DATABASE_VIEWS, PROPERTY_TYPES, STATUSES, galleryPreviews, databaseRows, makeProperty, pageTitle, timelineSpan } from './notionPages.mjs';

const RelationPages = createContext(null);
const ROWS_PER_PAGE = 50;

function groupRows(rows, getKey) {
  const groups = new Map();
  for (const row of rows) {
    const key = getKey(row);
    const items = groups.get(key);
    if (items) items.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

function EntryPages({ rows, label = t("항목 페이지"), children }) {
  const [index, setIndex] = useState(0);
  const last = Math.max(0, Math.ceil(rows.length / ROWS_PER_PAGE) - 1);
  const page = Math.min(index, last);
  const offset = page * ROWS_PER_PAGE;
  return <>
    {children(last > 0 ? rows.slice(offset, offset + ROWS_PER_PAGE) : rows)}
    {last > 0 && <nav className="notion-entry-pages" aria-label={label}>
      <span aria-live="polite">{offset + 1}–{Math.min(offset + ROWS_PER_PAGE, rows.length)} / {rows.length}</span>
      <button type="button" disabled={page === 0} onClick={() => setIndex(page - 1)}>{t("이전")}</button>
      <button type="button" disabled={page === last} onClick={() => setIndex(page + 1)}>{t("다음")}</button>
    </nav>}
  </>;
}

function RelationField({ label, value, onChange, byId, rowId }) {
  const contextPages = useContext(RelationPages);
  const pages = byId ?? contextPages;
  const [expanded, setExpanded] = useState(false);
  const current = pages.get(value);
  return (
    <select aria-label={label} value={current?.id ?? ''} onChange={(event) => onChange(event.target.value)}
      onFocus={() => setExpanded(true)} onPointerDown={() => setExpanded(true)} onBlur={() => setExpanded(false)}>
      <option value="">{t("연결 안 함")}</option>
      {expanded
        ? Array.from(pages.values(), (page) => page.id === rowId && page.id !== current?.id ? null : <option key={page.id} value={page.id}>{pageTitle(page)}</option>)
        : current && <option value={current.id}>{pageTitle(current)}</option>}
    </select>
  );
}

export function PropertyField({ property, value, onChange, byId, rowId }) {
  const label = property.name || t(PROPERTY_TYPES[property.type]);
  if (property.type === 'status') return (
    <select aria-label={label} value={value || STATUSES[0]} onChange={(event) => onChange(event.target.value)}>
      {STATUSES.map((status) => <option key={status} value={status}>{t(status)}</option>)}
    </select>
  );
  if (property.type === 'select') return (
    <select aria-label={label} value={property.options.includes(value) ? value : ''} onChange={(event) => onChange(event.target.value)}>
      <option value="">{t("선택 안 함")}</option>{property.options.map((option) => <option key={option}>{option}</option>)}
    </select>
  );
  if (property.type === 'relation') return <RelationField label={label} value={value} onChange={onChange} byId={byId} rowId={rowId} />;
  if (property.type === 'checkbox') return <input type="checkbox" aria-label={label} checked={value === true} onChange={(event) => onChange(event.target.checked)} />;
  const inputType = ['number', 'date', 'url'].includes(property.type) ? property.type : 'text';
  return <input type={inputType} step={inputType === 'number' ? 'any' : undefined} aria-label={label} value={typeof value === 'string' ? value : ''} onChange={(event) => onChange(event.target.value)} />;
}

function RowTitle({ row, onOpen }) {
  return <button type="button" className="notion-inline-link" onClick={() => onOpen(row.id)}><PageIcon page={row} size={15} />{pageTitle(row)}</button>;
}

function useMonth() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  return [month, (amount) => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1))];
}

function MonthToolbar({ month, changeMonth }) {
  return <div className="notion-db-toolbar">
    <button type="button" aria-label={t("이전 달")} onClick={() => changeMonth(-1)}><Icon name="left" size={15} /></button>
    <strong>{month.toLocaleDateString(locale(),{year:'numeric',month:'long'})}</strong>
    <button type="button" aria-label={t("다음 달")} onClick={() => changeMonth(1)}><Icon name="right" size={15} /></button>
  </div>;
}

const TableRow = memo(function TableRow({ row, properties, onOpen, onValue }) {
  return <tr>
    <th scope="row"><RowTitle row={row} onOpen={onOpen} /></th>
    {properties.map((property) => <td key={property.id}>
      <PropertyField property={property} value={row.values[property.id]} rowId={row.id} onChange={(value) => onValue(row.id, property.id, value)} />
    </td>)}
  </tr>;
});

function TableView({ rows, properties, byId, onOpen, onValue, onRenameProperty }) {
  return <div className="notion-table-scroll">
    <RelationPages.Provider value={byId}><table className="notion-table">
      <thead><tr><th scope="col">{t("이름")}</th>{properties.map((property) => <th scope="col" key={property.id}>
        <input aria-label={t("{} 속성 이름", property.name || t(PROPERTY_TYPES[property.type]))} value={property.name}
          placeholder={t(PROPERTY_TYPES[property.type])} onChange={(event) => onRenameProperty(property.id, event.target.value)} />
      </th>)}</tr></thead>
      <tbody>{rows.map((row) => <TableRow language={getLanguage()} key={row.id} row={row} properties={properties} onOpen={onOpen} onValue={onValue} />)}</tbody>
    </table></RelationPages.Provider>
  </div>;
}

function BoardView({ rows, status, onOpen, onValue, onCreate }) {
  const groups = status ? STATUSES : ['전체'];
  const grouped = useMemo(() => groupRows(rows, (row) => status ? row.values[status.id] || STATUSES[0] : '전체'), [rows, status]);
  const rowIds = useMemo(() => new Set(rows.map((row) => row.id)), [rows]);
  return <div className="notion-board">
    {groups.map((group) => (
      <section className="notion-board-column" key={group} aria-label={t(group)}
        onDragOver={(event) => { if (status) event.preventDefault(); }}
        onDrop={(event) => {
          if (!status) return;
          event.preventDefault();
          const id = event.dataTransfer.getData('text/plain');
          if (rowIds.has(id)) onValue(id, status.id, group);
        }}>
        <h3>{t(group)}</h3>
        <EntryPages rows={grouped.get(group) ?? []} label={t("{} 항목 페이지", t(group))}>{(items) => items.map((row) => (
          <div className="notion-board-card" key={row.id} draggable={Boolean(status)}
            onDragStart={(event) => event.dataTransfer.setData('text/plain', row.id)}>
            <RowTitle row={row} onOpen={onOpen} />
          </div>
        ))}</EntryPages>
        <button type="button" aria-label={t("{} 항목 추가", t(group))} onClick={() => onCreate(status ? { [status.id]: group } : {})}>{t("+ 항목 추가")}</button>
      </section>
    ))}
  </div>;
}

function CalendarView({ rows, dateProperty, onOpen, onCreate }) {
  const [month, changeMonth] = useMonth();
  const dateId = dateProperty?.id;
  const days = useMemo(() => {
    const first = shift(month, -month.getDay());
    return Array.from({ length: 42 }, (_, index) => shift(first, index));
  }, [month]);
  const itemsByDate = useMemo(() => dateId ? groupRows(rows, (row) => row.values[dateId] || '') : null, [rows, dateId]);
  if (!itemsByDate) return <p className="notion-muted">{t("날짜 속성을 추가하면 달력에 항목을 표시할 수 있어요.")}</p>;
  return <div className="notion-db-calendar">
    <MonthToolbar month={month} changeMonth={changeMonth} />
    <div className="notion-calendar-grid">
      {['일','월','화','수','목','금','토'].map((day) => <span className="notion-weekday" key={day}>{t(day)}</span>)}
      {days.map((date) => {
        const key = keyOf(date);
        return <div className={`notion-calendar-day ${date.getMonth() === month.getMonth() ? '' : 'outside'}`} key={key}>
          <button type="button" className="notion-day-number" aria-label={t("{} 항목 추가", key)} onClick={() => onCreate({ [dateProperty.id]: key })}>{date.getDate()}</button>
          {(itemsByDate.get(key) ?? []).map((row) => <RowTitle key={row.id} row={row} onOpen={onOpen} />)}
        </div>;
      })}
    </div>
    {itemsByDate.has('') && <div className="notion-undated">
      <span>{t("날짜 미정")}</span>
      <EntryPages rows={itemsByDate.get('')} label={t("날짜 미정 항목 페이지")}>{(items) => items.map((row) => <RowTitle key={row.id} row={row} onOpen={onOpen} />)}</EntryPages>
    </div>}
  </div>;
}

function GalleryView({ rows, onOpen }) {
  const summaries = galleryPreviews(rows);
  return <div className="notion-gallery">{rows.map((row, index) => {
    const summary = summaries[index];
    return <article className="notion-gallery-card" key={row.id}>
      <RowTitle row={row} onOpen={onOpen} />
      {summary && <p>{summary}</p>}
    </article>;
  })}</div>;
}

function TimelineView({ rows, dateProperties, onOpen }) {
  const [month, changeMonth] = useMonth();
  const [start, end] = dateProperties.map((property) => property.id);
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const first = keyOf(month);
  const last = keyOf(monthEnd);
  const days = Array.from({ length: monthEnd.getDate() }, (_, index) => index + 1);
  const scheduled = useMemo(() => start ? rows.flatMap((row) => {
    const span = timelineSpan(row.values[start], row.values[end], first, last);
    return span ? [{ row, span }] : [];
  }) : [], [rows, start, end, first, last]);
  if (!start) return <p className="notion-muted">{t("날짜 속성을 추가하면 타임라인에 항목을 표시할 수 있어요.")}</p>;
  return <div className="notion-db-timeline">
    <MonthToolbar month={month} changeMonth={changeMonth} />
    <EntryPages rows={scheduled} key={first} label={t("타임라인 항목 페이지")}>{(items) => <div className="notion-timeline-scroll">
      <div className="notion-timeline-grid" style={{ '--notion-days': days.length }}>
        <span>{t("항목")}</span>
        {days.map((day) => <span key={day}>{day}</span>)}
        {items.map(({ row, span }, index) => <div className="notion-timeline-row" key={row.id}>
          <div style={{ gridColumn: 1, gridRow: index + 2 }}><RowTitle row={row} onOpen={onOpen} /></div>
          <button type="button" className="notion-timeline-bar" style={{ gridRow: index + 2, gridColumn: `${span.start + 2} / ${span.end + 3}` }}
            title={pageTitle(row)} onClick={() => onOpen(row.id)}>{pageTitle(row)}</button>
        </div>)}
      </div>
    </div>}</EntryPages>
    {!scheduled.length && <p className="notion-muted">{t("이 달에 표시할 항목이 없어요.")}</p>}
  </div>;
}

function PropertyManager({ properties, entries, onAdd, onDelete }) {
  const dialog = useRef(null);
  const nameField = useRef(null);
  const [propertyName, setPropertyName] = useState('');
  const [propertyType, setPropertyType] = useState('text');
  const [choices, setChoices] = useState('');
  const options = [...new Set(choices.split(',').map(value => value.trim()).filter(Boolean))];
  const ready = propertyName.trim() && (propertyType !== 'select' || options.length > 0);

  function add(event) {
    event.preventDefault();
    if (!ready) return;
    onAdd(makeProperty(propertyName.trim(), propertyType, options));
    setPropertyName('');
    setChoices('');
    nameField.current.focus();
  }

  async function remove(property) {
    const count = entries.filter(row => Object.hasOwn(row.values, property.id) && row.values[property.id] !== '').length;
    const name = property.name || t(PROPERTY_TYPES[property.type]);
    const warning = count ? t("이 속성에 저장된 값 {}개도 함께 삭제됩니다.",count) : t("이 속성에 저장된 값은 없습니다.");
    if (await ask({
      title: t("속성을 삭제할까요?"), subject: name, icon: 'trash', danger: true, accept: t("삭제"),
      detail: warning + (" " + t("항목 페이지와 다른 속성은 유지됩니다.")),
    })) {
      onDelete(property.id);
      nameField.current.focus();
    }
  }

  return <>
    <button type="button" className="property-trigger" aria-haspopup="dialog"
      onClick={() => { dialog.current.showModal(); nameField.current.focus(); }}>
      <Icon name="settings" size={15} />{t("속성 관리")}
    </button>
    <dialog className="property-manager" ref={dialog} aria-labelledby="property-heading"
      onKeyDown={event => event.stopPropagation()}
      onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }}>
      <div className="property-inner">
        <header>
          <strong id="property-heading">{t("속성 관리")}</strong>
          <button type="button" className="icon-button" aria-label={t("닫기")} onClick={() => dialog.current.close()}><Icon name="close" /></button>
        </header>
        <form onSubmit={add}>
          <input ref={nameField} aria-label={t("새 속성 이름")} placeholder={t("속성 이름")} value={propertyName} onChange={event => setPropertyName(event.target.value)} />
          <select aria-label={t("새 속성 유형")} value={propertyType} onChange={event => setPropertyType(event.target.value)}>
            {Object.entries(PROPERTY_TYPES).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
          {propertyType === 'select' && <input aria-label={t("선택 옵션")} placeholder={t("옵션을 쉼표로 구분")} value={choices} onChange={event => setChoices(event.target.value)} />}
          <button className="notion-primary" type="submit" disabled={!ready}><Icon name="plus" size={14} />{t("속성 추가")}</button>
        </form>
        <div className="property-list">
          <div><span>{t("이름")}</span><small>{t("페이지 제목 · 필수")}</small></div>
          {properties.map(property => {
            const name = property.name || t(PROPERTY_TYPES[property.type]);
            return <div key={property.id}>
              <span>{name}</span><small>{t(PROPERTY_TYPES[property.type])}</small>
              <button type="button" className="icon-button" title={t("속성 삭제")} aria-label={name + (" " + t("속성 삭제"))} onClick={() => remove(property)}>
                <Icon name="trash" size={16} />
              </button>
            </div>;
          })}
        </div>
      </div>
    </dialog>
  </>;
}

export default function NotionDatabase({ database, entries, byId, onConfig, onOpen, onCreate, onValue, onDeleteProperty }) {
  const { properties, sortBy, descending, statusFilter, query, view } = database;
  const status = properties.find((property) => property.type === 'status');
  const dateProperties = useMemo(() => properties.filter((property) => property.type === 'date'), [properties]);
  const rows = useMemo(() => databaseRows({ properties, sortBy, descending, statusFilter, query }, entries),
    [properties, sortBy, descending, statusFilter, query, entries]);
  const resultsKey = JSON.stringify([view, sortBy, descending, statusFilter, query]);

  function renameProperty(id, name) {
    onConfig({ properties: properties.map((property) => property.id === id ? { ...property, name } : property) }, id);
  }

  return <section className="notion-database" aria-label={t("데이터베이스")}>
    <div className="notion-db-toolbar">
      <div className="notion-views" aria-label={t("데이터베이스 보기")} role="group">
        {Object.entries(DATABASE_VIEWS).map(([value, label]) => (
          <button type="button" aria-pressed={view === value} key={value} onClick={() => onConfig({ view: value })}>{t(label)}</button>
        ))}
      </div>
      <button type="button" className="notion-primary" onClick={() => onCreate(status && statusFilter ? { [status.id]: statusFilter } : {})}>{t("새 항목")}</button>
    </div>
    <div className="notion-db-toolbar notion-db-filters">
      {status && <label>{t("상태")}
        <select value={statusFilter || ''} onChange={(event) => onConfig({ statusFilter: event.target.value })}>
          <option value="">{t("전체")}</option>{STATUSES.map((name) => <option key={name} value={name}>{t(name)}</option>)}
        </select>
      </label>}
      <label>{t("정렬")}
        <select value={sortBy || ''} onChange={(event) => onConfig({ sortBy: event.target.value })}>
          <option value="">{t("최근 추가순")}</option><option value="title">{t("이름")}</option>
          {properties.map((property) => <option value={property.id} key={property.id}>{property.name || t(PROPERTY_TYPES[property.type])}</option>)}
        </select>
      </label>
      {sortBy && <button type="button" onClick={() => onConfig({ descending: !descending })}>{descending ? t("내림차순") : t("오름차순")}</button>}
      <input type="search" aria-label={t("데이터베이스 검색")} placeholder={t("항목 검색")} value={query || ''} onChange={(event) => onConfig({ query: event.target.value }, 'query')} />
      <PropertyManager properties={properties} entries={entries} onDelete={onDeleteProperty}
        onAdd={property => onConfig({ properties: [...properties, property] })} />
    </div>
    {view === 'table' && <EntryPages rows={rows} key={resultsKey}>{(items) => (
      <TableView rows={items} properties={properties} byId={byId} onOpen={onOpen} onValue={onValue} onRenameProperty={renameProperty} />
    )}</EntryPages>}
    {view === 'board' && <BoardView rows={rows} status={status} onOpen={onOpen} onValue={onValue} onCreate={onCreate} key={resultsKey} />}
    {view === 'list' && <EntryPages rows={rows} key={resultsKey}>{(items) => (
      <ul className="notion-db-list">{items.map((row) => <li key={row.id}><RowTitle row={row} onOpen={onOpen} /></li>)}</ul>
    )}</EntryPages>}
    {view === 'calendar' && <CalendarView rows={rows} dateProperty={dateProperties[0]} onOpen={onOpen} onCreate={onCreate} />}
    {view === 'gallery' && <EntryPages rows={rows} key={resultsKey}>{(items) => <GalleryView rows={items} onOpen={onOpen} />}</EntryPages>}
    {view === 'timeline' && <TimelineView rows={rows} dateProperties={dateProperties} onOpen={onOpen} />}
    {rows.length === 0 && <p className="notion-muted">{entries.length ? t("조건에 맞는 항목이 없어요.") : t("아직 항목이 없어요.")}</p>}
  </section>;
}
