// Pure logic: no DOM, no storage. Works in the browser (global MedCore) and in Node.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MedCore = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';
  const EQUIPMENT_FIELDS = ['id', 'tag', 'name', 'category', 'manufacturer', 'model', 'serial', 'department',
    'status', 'critical', 'install_date', 'pm_interval_months', 'last_pm', 'notes'];
  const LOG_FIELDS = ['id', 'equipment_id', 'date', 'type', 'description', 'downtime_hours', 'parts', 'cost', 'technician'];
  const STATUSES = ['working', 'needs_repair', 'out_of_service', 'retired'];
  const LOG_TYPES = ['preventive', 'corrective', 'inspection'];

  // Dates are plain YYYY-MM-DD strings, so time zones never move a deadline.
  function isDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3];
  }
  function addMonths(date, months) {
    const [y, m, d] = date.split('-').map(Number);
    const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
  }
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

  // Next preventive maintenance: latest of last_pm and logged preventive work, else the install date.
  // Returns null when no interval is set, '' when there is no date to count from.
  function nextPm(eq, log) {
    const n = parseInt(eq.pm_interval_months, 10);
    if (!(n > 0)) return null;
    const done = log.filter(l => l.equipment_id === eq.id && l.type === 'preventive').map(l => l.date);
    const base = [eq.last_pm, ...done].filter(isDate).sort().pop() || (isDate(eq.install_date) ? eq.install_date : '');
    return base ? addMonths(base, n) : '';
  }
  // 'none' | 'unknown' | 'overdue' | 'soon' | 'ok'
  function pmState(eq, log, today, soonDays = 30) {
    if (eq.status === 'retired') return 'none';
    const due = nextPm(eq, log);
    if (due === null) return 'none';
    if (due === '') return 'unknown';
    const left = daysBetween(today, due);
    return left < 0 ? 'overdue' : left <= soonDays ? 'soon' : 'ok';
  }
  function summary(equipment, log, today) {
    const s = { total: 0, down: 0, overdue: 0, soon: 0 };
    for (const e of equipment) {
      if (e.status === 'retired') continue;
      s.total++;
      if (e.status === 'out_of_service' || e.status === 'needs_repair') s.down++;
      const p = pmState(e, log, today);
      if (p === 'overdue') s.overdue++;
      if (p === 'soon') s.soon++;
    }
    return s;
  }

  // CSV (RFC 4180). Text starting with = + - @ gets a leading ' so spreadsheets do not run it as a formula.
  function toCsv(rows, fields) {
    const cell = v => {
      let s = v == null ? '' : String(v);
      if (/^'*[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [fields.join(','), ...rows.map(r => fields.map(f => cell(r[f])).join(','))].join('\r\n') + '\r\n';
  }
  function parseCsv(text) {
    text = text.replace(/^\ufeff/, '');
    const first = text.split(/\r?\n/, 1)[0];
    const sep = first.includes(';') && !first.includes(',') ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    const endCell = () => { row.push(cur); cur = ''; };
    const endRow = () => { endCell(); if (row.length > 1 || row[0] !== '') rows.push(row); row = []; };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"' && cur === '') q = true;
      else if (c === sep) endCell();
      else if (c === '\n') endRow();
      else if (c !== '\r') cur += c;
    }
    if (cur !== '' || row.length) endRow();
    if (!rows.length) return [];
    const head = rows.shift().map(h => h.trim().toLowerCase());
    return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').replace(/^'(?='*[=+\-@\t\r])/, '')])));
  }

  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function cleanEquipment(r) {
    const e = {};
    for (const f of EQUIPMENT_FIELDS) e[f] = r[f] == null ? '' : String(r[f]).trim();
    if (!e.name) throw new Error('name');
    e.id = e.id || newId();
    if (!STATUSES.includes(e.status)) e.status = 'working';
    e.critical = /^(1|true|yes)$/i.test(e.critical) ? '1' : '';
    for (const f of ['install_date', 'last_pm']) if (e[f] && !isDate(e[f])) throw new Error(f);
    if (e.pm_interval_months && !/^\d{1,3}$/.test(e.pm_interval_months)) throw new Error('pm_interval_months');
    return e;
  }
  function cleanLog(r) {
    const l = {};
    for (const f of LOG_FIELDS) l[f] = r[f] == null ? '' : String(r[f]).trim();
    if (!l.equipment_id) throw new Error('equipment_id');
    if (!isDate(l.date)) throw new Error('date');
    if (!LOG_TYPES.includes(l.type)) throw new Error('type');
    for (const f of ['downtime_hours', 'cost']) {
      l[f] = l[f].replace(',', '.');
      if (l[f] && !/^\d+(\.\d+)?$/.test(l[f])) throw new Error(f);
    }
    l.id = l.id || newId();
    return l;
  }
  // Adds new records and replaces those with the same id. Never deletes.
  function merge(current, incoming) {
    const m = new Map(current.map(x => [x.id, x]));
    for (const x of incoming) m.set(x.id, x);
    return [...m.values()];
  }
  return { EQUIPMENT_FIELDS, LOG_FIELDS, STATUSES, LOG_TYPES, isDate, addMonths, daysBetween, nextPm, pmState, summary,
    toCsv, parseCsv, cleanEquipment, cleanLog, merge, newId };
});
