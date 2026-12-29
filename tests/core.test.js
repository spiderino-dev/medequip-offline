// Run with: node tests/core.test.js   (or open tests/index.html in a browser)
(function () {
  const C = typeof MedCore !== 'undefined' ? MedCore : require('../core.js');
  let n = 0; const eq = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`); };
  const throws = (f, m) => { n++; try { f(); } catch (e) { return; } throw new Error(m + ': no error'); };
  eq(C.addMonths('2026-01-31', 1), '2026-02-28', 'month end is clamped'); eq(C.addMonths('2027-08-31', 6), '2028-02-29', 'leap year'); eq(C.addMonths('2026-11-15', 3), '2027-02-15', 'year change');
  eq([C.isDate('2026-02-30'), C.isDate('2028-02-29'), C.isDate('1/2/2026')], [false, true, false], 'isDate');
  const e = C.cleanEquipment({ id: 'a', name: 'Pump', pm_interval_months: '6', install_date: '2026-01-10' }), log = [];
  eq(C.nextPm(e, log), '2026-07-10', 'counts from install date');
  log.push(C.cleanLog({ equipment_id: 'a', date: '2026-03-01', type: 'preventive' }), C.cleanLog({ equipment_id: 'a', date: '2026-05-01', type: 'corrective' }), C.cleanLog({ equipment_id: 'b', date: '2026-06-01', type: 'preventive' }));
  eq(C.nextPm(e, log), '2026-09-01', 'only own preventive work moves the deadline');
  eq(C.nextPm({ ...e, last_pm: '2026-04-01' }, log), '2026-10-01', 'latest date wins');
  eq(['2026-09-02', '2026-09-01', '2026-08-02', '2026-08-01'].map(d => C.pmState(e, log, d)), ['overdue', 'soon', 'soon', 'ok'], 'pmState limits');
  eq([C.pmState({ ...e, status: 'retired' }, log, '2030-01-01'), C.pmState({ id: 'z', pm_interval_months: '6' }, [], '2026-01-01'), C.pmState({ id: 'z' }, [], '2026-01-01')], ['none', 'unknown', 'none'], 'pmState special cases');
  eq(C.summary([e, { ...e, id: 'c', status: 'needs_repair', pm_interval_months: '' }, { ...e, id: 'd', status: 'retired' }], log, '2026-09-10'), { total: 2, down: 1, overdue: 1, soon: 0 }, 'summary');
  const rows = [{ a: 'x, "y"\nz', b: '=1+1' }, { a: "'=2", b: '-5' }, { a: '', b: 'é;ok' }];
  eq(C.parseCsv('\ufeff' + C.toCsv(rows, ['a', 'b'])), rows, 'CSV round trip'); n++; if (!C.toCsv(rows, ['b']).includes("'=1+1")) throw new Error('formula not neutralised');
  eq(C.parseCsv('Name;Tag\r\nPump;1\r\n'), [{ name: 'Pump', tag: '1' }], 'semicolon CSV');
  throws(() => C.cleanEquipment({ name: ' ' }), 'name required'); throws(() => C.cleanEquipment({ name: 'x', last_pm: '31/01/2026' }), 'bad date'); throws(() => C.cleanLog({ equipment_id: 'a', date: '2026-01-01', type: 'other' }), 'bad type'); throws(() => C.cleanLog({ equipment_id: 'a', date: '2026-01-01', type: 'corrective', cost: '-3' }), 'negative cost');
  eq(C.cleanLog({ id: 'l', equipment_id: 'a', date: '2026-01-01', type: 'corrective', downtime_hours: '2,5' }).downtime_hours, '2.5', 'decimal comma');
  eq(C.merge([{ id: 1, v: 1 }, { id: 2 }], [{ id: 1, v: 2 }, { id: 3 }]), [{ id: 1, v: 2 }, { id: 2 }, { id: 3 }], 'merge');
  const msg = `OK: ${n} checks passed`; if (typeof document !== 'undefined') document.body.textContent = msg; else console.log(msg);
})();
