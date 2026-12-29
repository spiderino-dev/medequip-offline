'use strict';
const C = MedCore, KEY = 'medequip-offline', $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
let db = { equipment: [], log: [], lang: '' }, filter = 'all';
try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* first run or storage blocked */ }
if (!I18N[db.lang]) db.lang = I18N[navigator.language.slice(0, 2)] ? navigator.language.slice(0, 2) : 'en';
const t = k => I18N[db.lang][k] ?? I18N.en[k] ?? k;
const say = (m, bad) => { $('#msg').textContent = m; $('#msg').className = bad ? 'bad' : ''; };

// Returns false and keeps the old data when the browser refuses to store it.
function commit(change) {
  const next = { ...db, ...change };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) { say(t('full'), true); alertBox(t('full')); return false; }
  db = next; render(); return true;
}
function alertBox(text) { const p = $('#dlg .err'); if (p) p.textContent = text; }

const PM = { overdue: 'bad', soon: 'warn', ok: 'ok', unknown: 'warn' };
function pmText(e) {
  const s = C.pmState(e, db.log, today()); if (s === 'none') return '';
  return `<span class="${PM[s]}">${t('next_pm')}: ${s === 'unknown' ? t('unknown') : C.nextPm(e, db.log)}${s === 'overdue' ? ' · ' + t('overdue') : ''}</span>`;
}
const isDown = e => e.status === 'needs_repair' || e.status === 'out_of_service';
function render() {
  document.documentElement.lang = db.lang; $('#h').textContent = document.title = t('title');
  $('#q').placeholder = t('search'); $('#q').setAttribute('aria-label', t('search'));
  for (const [id, k] of [['add', 'add'], ['data', 'backup'], ['print', 'print']]) $('#' + id).textContent = t(k);
  $('#lang').innerHTML = Object.keys(I18N).map(k => `<option value="${k}" ${k === db.lang ? 'selected' : ''}>${I18N[k]._}</option>`).join('');
  const s = C.summary(db.equipment, db.log, today());
  $('#tiles').innerHTML = [['all', 'total', s.total], ['down', 'down', s.down], ['overdue', 'overdue', s.overdue], ['soon', 'soon', s.soon]]
    .map(([f, k, n]) => `<button data-f="${f}" aria-pressed="${f === filter}"><b>${n}</b>${t(k)}</button>`).join('');
  const q = $('#q').value.trim().toLowerCase();
  const rows = db.equipment.filter(e => (filter === 'all' || (filter === 'down' ? isDown(e) : C.pmState(e, db.log, today()) === filter)) &&
    (!q || [e.tag, e.name, e.category, e.manufacturer, e.model, e.serial, e.department].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (a.status === 'retired') - (b.status === 'retired') || (b.critical ? 1 : 0) - (a.critical ? 1 : 0) || a.name.localeCompare(b.name));
  $('#list').innerHTML = rows.map(e => `<li><button data-id="${esc(e.id)}"><span><b>${e.critical ? '★ ' : ''}${esc(e.name)}</b> <small>${esc([e.tag, e.manufacturer, e.model, e.department].filter(Boolean).join(' · '))}</small></span>
    <span><span class="${e.status === 'working' ? 'ok' : e.status === 'retired' ? '' : 'bad'}">${t(e.status)}</span> ${pmText(e) && '· ' + pmText(e)}</span></button></li>`).join('') || `<li><small>${t('empty')}</small></li>`;
}

function field(f, v, type = 'text', extra = '') { return `<label>${t(f)}<input name="${f}" type="${type}" value="${esc(v)}" ${extra}></label>`; }
const select = (f, opts, v) => `<label>${t(f)}<select name="${f}">${opts.map(o => `<option value="${o}" ${o === v ? 'selected' : ''}>${t(o)}</option>`).join('')}</select></label>`;
function open(html) { $('#dlg').innerHTML = html; if (!$('#dlg').open) $('#dlg').showModal(); $('#dlg').scrollTop = 0; }
const close = () => $('#dlg').close();
// First tap arms the button, second tap deletes.
function twoTap(btn, fn) { btn.onclick = () => { if (btn.dataset.armed) fn(); else { btn.dataset.armed = 1; btn.textContent = t('confirm'); } }; }
function form(html, clean, done, back) {
  open(`<form novalidate>${html}<p class="err bad" role="alert"></p><div class="act"><button class="main">${t('save')}</button><button type="button" id="no">${t('cancel')}</button></div></form>`);
  $('#no').onclick = back;
  $('#dlg form').onsubmit = ev => { ev.preventDefault(); let r; try { r = clean(Object.fromEntries(new FormData(ev.target))); } catch (e) { alertBox(t('bad') + t(e.message)); return; } done(r); };
}
function editEquipment(e = {}) {
  form(`<h2>${t(e.id ? 'edit' : 'add')}</h2><div class="grid">${field('name', e.name)}${field('tag', e.tag)}${field('category', e.category)}${field('department', e.department)}${field('manufacturer', e.manufacturer)}${field('model', e.model)}${field('serial', e.serial)}
    ${select('status', C.STATUSES, e.status || 'working')}${field('install_date', e.install_date, 'date')}${field('last_pm', e.last_pm, 'date')}${field('pm_interval_months', e.pm_interval_months, 'number', 'min="0" max="999"')}
    <label class="ck"><input type="checkbox" name="critical" value="1" ${e.critical ? 'checked' : ''}>${t('critical')}</label><label class="wide">${t('notes')}<textarea name="notes" rows="3">${esc(e.notes)}</textarea></label></div>`,
    r => C.cleanEquipment({ ...r, id: e.id }), r => { if (commit({ equipment: C.merge(db.equipment, [r]) })) show(r.id); }, () => e.id ? show(e.id) : close());
}
function editLog(eq) {
  form(`<h2>${t('addlog')} · ${esc(eq.name)}</h2><div class="grid">${field('date', today(), 'date')}${select('type', C.LOG_TYPES, 'preventive')}${field('technician', '')}${field('downtime_hours', '', 'text', 'inputmode="decimal"')}${field('parts', '')}${field('cost', '', 'text', 'inputmode="decimal"')}${select('status', C.STATUSES, eq.status)}
    <label class="wide">${t('description')}<textarea name="description" rows="3"></textarea></label></div>`,
    r => ({ log: C.cleanLog({ ...r, equipment_id: eq.id }), status: r.status }),
    r => { if (commit({ log: C.merge(db.log, [r.log]), equipment: C.merge(db.equipment, [{ ...eq, status: r.status }]) })) show(eq.id); }, () => show(eq.id));
}
function show(id) {
  const e = db.equipment.find(x => x.id === id); if (!e) return close();
  const log = db.log.filter(l => l.equipment_id === id).sort((a, b) => b.date.localeCompare(a.date));
  open(`<h2>${esc(e.name)}</h2><p>${pmText(e)}</p><dl>${C.EQUIPMENT_FIELDS.filter(f => !['id', 'name'].includes(f) && e[f]).map(f => `<dt>${t(f)}</dt><dd>${f === 'status' ? t(e.status) : f === 'critical' ? '★' : esc(e[f])}</dd>`).join('')}</dl>
    <div class="act"><button class="main" id="al">${t('addlog')}</button><button id="ed">${t('edit')}</button><button class="danger" id="rm">${t('del')}</button><button id="cl">${t('close')}</button></div>
    <h3>${t('log')}</h3>${log.map(l => `<div class="entry"><b>${l.date} · ${t(l.type)}</b> ${esc(l.description)}<br><small>${['technician', 'downtime_hours', 'parts', 'cost'].filter(f => l[f]).map(f => t(f) + ': ' + esc(l[f])).join(' · ')}</small></div>`).join('') || `<small>${t('nolog')}</small>`}<p class="err bad" role="alert"></p>`);
  $('#al').onclick = () => editLog(e); $('#ed').onclick = () => editEquipment(e); $('#cl').onclick = close;
  twoTap($('#rm'), () => { if (commit({ equipment: db.equipment.filter(x => x.id !== id), log: db.log.filter(l => l.equipment_id !== id) })) close(); });
}
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = `${name}_${today()}.${type.includes('json') ? 'json' : 'csv'}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function dataDialog() {
  open(`<h2>${t('backup')}</h2><p>${t('info')}</p><div class="act"><button class="main" id="x1">${t('expjson')}</button><button id="x2">${t('expeq')}</button><button id="x3">${t('explog')}</button><button id="x4">${t('imp')}</button><button id="cl">${t('close')}</button></div>`);
  $('#x1').onclick = () => download('medequip_backup', JSON.stringify({ app: KEY, version: 1, equipment: db.equipment, log: db.log }, null, 1), 'application/json');
  $('#x2').onclick = () => download('equipment', '\ufeff' + C.toCsv(db.equipment, C.EQUIPMENT_FIELDS), 'text/csv');
  $('#x3').onclick = () => download('worklog', '\ufeff' + C.toCsv(db.log, C.LOG_FIELDS), 'text/csv');
  $('#x4').onclick = () => $('#file').click(); $('#cl').onclick = close;
}
function importText(text) {
  let eq = [], lg = [], skipped = 0;
  if (text.trimStart().startsWith('{')) { const j = JSON.parse(text); if (j.app !== KEY) throw Error(); eq = j.equipment || []; lg = j.log || []; }
  else { const r = C.parseCsv(text); if (!r.length) throw Error(); if ('equipment_id' in r[0]) lg = r; else if ('name' in r[0]) eq = r; else throw Error(); }
  const ok = (a, f) => a.flatMap(x => { try { return [f(x)]; } catch (e) { skipped++; return []; } });
  eq = ok(eq, C.cleanEquipment); lg = ok(lg, C.cleanLog);
  const equipment = C.merge(db.equipment, eq), ids = new Set(equipment.map(e => e.id)), good = lg.filter(l => ids.has(l.equipment_id)); skipped += lg.length - good.length;
  if (commit({ equipment, log: C.merge(db.log, good) })) say(t('imported') + (eq.length + good.length) + (skipped ? ' · ' + t('skipped') + skipped : ''));
}
$('#file').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; close(); try { importText(await f.text()); } catch (e) { say(t('badfile'), true); } };
$('#lang').onchange = ev => commit({ lang: ev.target.value });
$('#q').oninput = render; $('#add').onclick = () => editEquipment(); $('#data').onclick = dataDialog; $('#print').onclick = () => print();
$('#tiles').onclick = ev => { const b = ev.target.closest('[data-f]'); if (b) { filter = b.dataset.f; render(); } };
$('#list').onclick = ev => { const b = ev.target.closest('[data-id]'); if (b) show(b.dataset.id); };
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
