import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Armchair, ArrowLeftRight, Copy, FileSpreadsheet, FileText, Move, Plus, Search, Undo2, Upload, Users, UserX, Wand2, X } from 'lucide-react';
import { SectionTitle, StatBox } from './Kit';
import DevoteePicker from './BusDevoteePicker';
import { busService, BUS_SEAT_TYPES } from '../services/busService';
import { alertError, alertSuccess, confirmDialog } from '../utils/sweetAlert';
import { DECKS, SEAT_FILL, autoSeat, buildChart, chartText, downloadChartExcel, downloadChartPdf, matchPeople, readChartExcel } from '../utils/busChart';

const BTN = 'flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] font-semibold text-text-muted hover:text-text-main disabled:opacity-50';
const BTN_ON = 'flex items-center gap-1.5 rounded-lg bg-gradient-to-br from-[#3B82F6] to-[#2563EB] px-3 py-2 text-[12.5px] font-semibold text-white shadow-md active:scale-95 disabled:opacity-50';
const INK = '#2B1A12';
const properName = (s) => String(s || '').trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const CROSS = 'linear-gradient(to top right,transparent calc(50% - 1px),currentColor 0 calc(50% + 1px),transparent 0),linear-gradient(to bottom right,transparent calc(50% - 1px),currentColor 0 calc(50% + 1px),transparent 0)';

// ───────────────────────── One sofa ─────────────────────────────────────────
function Sofa({ k, chart, query, moving, picked, disabled, onTap }) {
  const s = chart.seats[k];
  const names = s.passengers.map(p => p.name);
  const hit = query && names.some(n => n.toLowerCase().includes(query));
  const type = BUS_SEAT_TYPES[s.seatType].short;
  const style = s.reserved
    ? { backgroundImage: CROSS, borderStyle: 'dashed' }
    : { background: names.length ? SEAT_FILL[s.seatType] : '#fff', color: INK };
  return (
    <button type="button" data-seat={k} disabled={disabled}
      onClick={(e) => onTap(k, e.target.closest('[data-n]')?.dataset.n)}
      className={`flex min-h-[92px] min-w-0 flex-col gap-1 rounded-xl border border-[#8A7565] p-1.5 text-left transition-opacity disabled:cursor-default ${s.reserved ? 'text-text-muted' : ''} ${query && !hit ? 'opacity-30' : ''} ${hit ? 'ring-4 ring-[#2563EB]' : ''}`}
      style={style}>
      <span className="flex justify-between gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
        style={{ background: names.length ? 'rgba(255,255,255,.65)' : s.reserved ? '#E5E7EB' : SEAT_FILL[s.seatType], color: INK }}>
        <span>{chart.label(k)}</span><span>{names.length || type}</span>
      </span>
      {s.reserved ? <span className="m-auto rounded bg-surface px-1.5 text-[12px] font-semibold">Reserved</span>
        : names.length ? names.map((n, i) => {
          const on = picked?.from === k && picked.names.includes(n);
          return (
            <span key={i} data-n={i} style={on ? { background: '#2563EB', color: '#fff' } : undefined}
              className={`break-words px-0.5 text-[12px] font-semibold leading-tight ${moving ? 'rounded-md border border-dashed border-current !px-1.5 py-1.5' : ''}`}>{n}</span>
          );
        }) : <span className="m-auto text-[12px] font-semibold">{disabled ? 'Empty' : '+ Add'}</span>}
    </button>
  );
}

// ───────────────────────── Sofa editor sheet ────────────────────────────────
function SofaSheet({ k, chart, onSave, onClose }) {
  const s = chart.seats[k];
  const [text, setText] = useState('');
  const textRef = useRef('');
  const setBoth = (t) => { textRef.current = t; setText(t); };
  const [label, setLabel] = useState(chart.label(k));

  const addPeople = (list) => { if (list.length) onSave({ [k]: { passengers: [...s.passengers, ...list] } }); };
  const addTyped = () => {
    addPeople(textRef.current.split(/[,;]+/).map(properName).filter(Boolean).map(name => ({ name, devoteeId: '' })));
    setBoth('');
  };
  const close = () => { addTyped(); onClose(); };
  const saveLabel = () => {
    const v = label.trim();
    onSave({ [k]: { config: v && v !== chart.autoLabel(k) ? { label: v } : {} } });
    if (!v) setLabel(chart.autoLabel(k));
  };
  const move = (i, to) => onSave({
    [k]: { passengers: s.passengers.filter((_, j) => j !== i) },
    [to]: { passengers: [...chart.seats[to].passengers, s.passengers[i]] },
  });
  const toggleReserved = () => {
    if (!s.reserved && s.passengers.length) { alertError('Sofa is not empty', 'Move or remove the people first, then mark this sofa reserved.'); return; }
    onSave({ [k]: { reserved: !s.reserved } });
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={close}>
      <div className="flex max-h-[88vh] min-h-[380px] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border-light px-4 py-3">
          <SectionTitle icon={Armchair} tone="blue" title={`Sofa ${chart.label(k)}`} sub={DECKS[k[0]]} />
          <button onClick={close} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-xl text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {s.passengers.map((p, i) => (
            <div key={`${p.name}-${i}`} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 break-words text-[13px] font-semibold text-text-main">{p.name}</span>
              <select value="" aria-label={`Move ${p.name}`} onChange={(e) => move(i, e.target.value)}
                className="h-9 w-24 rounded-xl border border-border-light bg-surface px-2 text-[12px] font-semibold text-text-muted">
                <option value="">Move to</option>
                {chart.keys.filter(x => x !== k && !chart.seats[x].reserved).map(x => <option key={x} value={x}>{chart.label(x)} ({chart.seats[x].passengers.length || 'empty'})</option>)}
              </select>
              <button type="button" title="Remove from sofa" onClick={() => onSave({ [k]: { passengers: s.passengers.filter((_, j) => j !== i) } })}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 dark:bg-rose-950 dark:border-rose-900"><X className="h-4 w-4" /></button>
            </div>
          ))}
          {!s.reserved && (
            <div>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <DevoteePicker value={text} placeholder="Search devotee or type name" onText={setBoth} onCommit={addTyped}
                    onPick={(d) => { setBoth(''); if (d) addPeople([{ name: d.name, devoteeId: d.id }]); }} />
                </div>
                <button type="button" onClick={addTyped} className={`${BTN_ON} h-[42px]`}><Plus className="h-3.5 w-3.5" />Add</button>
              </div>
              <p className="mt-1.5 text-[11px] text-text-muted">Add as many people as you need. Separate typed names with commas.</p>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 border-t border-border-light pt-3 text-[12px] font-semibold text-text-muted">
            <label className="flex items-center gap-1.5">Sofa no.
              <input value={label} maxLength={8} onChange={(e) => setLabel(e.target.value)} onBlur={saveLabel}
                className="w-16 rounded-lg border border-border-light bg-surface px-2 py-1.5 text-text-main outline-none focus:border-primary" />
            </label>
            <label className="flex items-center gap-1.5">Type
              <select value={s.seatType} onChange={(e) => onSave({ [k]: { seatType: e.target.value } })}
                className="rounded-lg border border-border-light bg-surface px-2 py-1.5 text-text-main">
                {Object.values(BUS_SEAT_TYPES).map(t => <option key={t.key} value={t.key}>{t.short}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={s.reserved} onChange={toggleReserved} className="h-4 w-4" />Reserved</label>
          </div>
        </div>
        <div className="border-t border-border-light p-3"><button onClick={close} className={`${BTN_ON} w-full justify-center`}>Done</button></div>
      </div>
    </div>,
    document.body
  );
}

// ───────────────────────── Bus chart ────────────────────────────────────────
// The parent re-renders on every bus change/sync event, so this reads the service directly.
export default function BusChart({ event, canEdit }) {
  const eventId = event.id;
  const config = busService.getChartConfig(eventId);
  const chart = buildChart(busService.getSeats(eventId), config);
  const booked = busService.getBookings(eventId).flatMap(b => b.passengers.map(p => ({ ...p, bookingId: b.id, seatType: b.seatType })));
  const bookedKey = JSON.stringify(booked) + JSON.stringify(chart.people);
  const { unseated, maybe, extra } = useMemo(() => matchPeople(booked, chart.people), [bookedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const [open, setOpen] = useState(null);
  const [moving, setMoving] = useState(false);
  const [picked, setPicked] = useState(null); // { from: seatKey, names } | { from: 'tray', person }
  const [find, setFind] = useState('');
  const [undo, setUndo] = useState([]);
  const [busy, setBusy] = useState('');
  const fileRef = useRef(null);
  const query = find.trim().toLowerCase();

  const save = (changes) => {
    const before = Object.fromEntries(Object.keys(changes).map(k => {
      const { passengers, seatType, reserved, config: c } = chart.seats[k];
      return [k, { passengers, seatType, reserved, config: c }];
    }));
    setUndo(u => [...u.slice(-29), before]);
    busService.saveSeats(eventId, changes);
  };
  const undoLast = () => { const last = undo[undo.length - 1]; if (last) { setUndo(undo.slice(0, -1)); busService.saveSeats(eventId, last); } };

  const tap = (k, n) => {
    const seat = chart.seats[k];
    if (picked && !(picked.from === k)) {
      if (seat.reserved) { alertError('Reserved', `Sofa ${chart.label(k)} is reserved.`); return; }
      if (picked.from === 'tray') {
        const { name, devoteeId } = picked.person;
        save({ [k]: { passengers: [...seat.passengers, { name, devoteeId }] } });
      } else {
        const from = chart.seats[picked.from].passengers;
        const going = from.filter(p => picked.names.includes(p.name));
        if (going.length) save({ [picked.from]: { passengers: from.filter(p => !going.includes(p)) }, [k]: { passengers: [...seat.passengers, ...going] } });
      }
      setPicked(null);
      return;
    }
    if (!moving) { setOpen(k); return; }
    if (!seat.passengers.length) return;
    const all = seat.passengers.map(p => p.name);
    const cur = picked?.from === k ? picked.names : [];
    const name = n == null ? null : all[n];
    const names = name == null ? (cur.length === all.length ? [] : all) : cur.includes(name) ? cur.filter(x => x !== name) : [...cur, name];
    setPicked(names.length ? { from: k, names } : null);
  };

  const fillFromBookings = async () => {
    const { changes, placed } = autoSeat(chart, unseated);
    if (!placed) { alertError('No matching empty sofa', 'There is no empty sofa of the right type. Tap a name, then tap the sofa where they should sit.'); return; }
    save(changes);
    const left = unseated.length - placed;
    alertSuccess(`${placed} seated`, left ? `${left} could not be placed because no matching sofa is empty.` : 'You can still move anyone.');
  };
  const samePerson = ({ person, seated }) => save({
    [seated.seatKey]: { passengers: chart.seats[seated.seatKey].passengers.map(p => (p.name === seated.name ? { name: person.name, devoteeId: person.devoteeId } : p)) },
  });

  const run = async (what, fn) => {
    setBusy(what);
    try { await fn(); } catch (e) { alertError(`Could not ${what}`, e?.message); } finally { setBusy(''); }
  };
  const copy = () => run('copy the chart', async () => { await navigator.clipboard.writeText(chartText(event, chart)); alertSuccess('Copied', 'The sofa-wise list is on your clipboard. Paste it into WhatsApp.'); });
  const importFile = (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    run('import the file', async () => {
      const data = await readChartExcel(file);
      if (chart.people.length) {
        const ok = await confirmDialog({ title: 'Replace this chart?', text: `The ${chart.people.length} people on the chart now will be replaced by the ${data.people} in the file. Undo brings them back.`, confirmText: 'Replace', danger: true });
        if (!ok) return;
      }
      const clear = Object.fromEntries(chart.keys.filter(k => !data.seats[k]).map(k => [k, { passengers: [], reserved: false }]));
      // Sofas beyond the current row count are not in chart.seats yet; undo empties them.
      const blank = { passengers: [], reserved: false, config: {} };
      const changes = { ...clear, ...data.seats };
      setUndo(u => [...u.slice(-29), Object.fromEntries(Object.keys(changes).map(k => {
        const s = chart.seats[k]; return [k, s ? { passengers: s.passengers, seatType: s.seatType, reserved: s.reserved, config: s.config } : blank];
      }))]);
      busService.saveChartConfig(eventId, { rows: data.rows, flip: data.flip });
      busService.saveSeats(eventId, changes);
      alertSuccess('Imported', `${data.people} people are on the bus chart.`);
    });
  };
  const setRows = (n) => {
    busService.saveChartConfig(eventId, { rows: n });
    if (chart.rows > n) {
      const used = Math.max(0, ...chart.keys.filter(k => chart.seats[k].passengers.length || chart.seats[k].reserved).map(k => Number(k.split('-')[2])));
      if (used > n) alertError('Row still in use', `Row ${used} has people or a reserved sofa, so it stays on the chart until you empty it.`);
    }
  };

  const freeSingle = chart.free.filter(k => chart.seats[k].seatType === 'single_sofo').length;
  const hint = picked ? `Now tap the sofa for ${picked.from === 'tray' ? picked.person.name : picked.names.join(', ')}.`
    : moving ? 'Tap a name to pick it, or a sofa number to pick everyone on it.' : canEdit ? 'Tap a sofa to add or change people.' : '';

  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatBox icon={Users} tone="green" label="Seated" value={chart.people.length} />
        <StatBox icon={UserX} tone="red" label="Booked, no sofa" value={unseated.length + maybe.length} />
        <StatBox icon={Armchair} tone="teal" label="Empty single" value={freeSingle} />
        <StatBox icon={Armchair} tone="amber" label="Empty double" value={chart.free.length - freeSingle} />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {canEdit && <button onClick={() => { setMoving(!moving); setPicked(null); }} aria-pressed={moving} className={moving ? BTN_ON : BTN}><Move className="h-3.5 w-3.5" />{moving ? 'Finish moving' : 'Move people'}</button>}
        {canEdit && <button onClick={undoLast} disabled={!undo.length} className={BTN}><Undo2 className="h-3.5 w-3.5" />Undo</button>}
        <button onClick={copy} disabled={!chart.people.length} className={BTN}><Copy className="h-3.5 w-3.5" />Copy list</button>
        <button onClick={() => run('make the PDF', () => downloadChartPdf(event, chart))} disabled={!!busy} className={BTN}><FileText className="h-3.5 w-3.5" />PDF</button>
        <button onClick={() => run('make the Excel file', () => downloadChartExcel(event, chart))} disabled={!!busy} className={BTN}><FileSpreadsheet className="h-3.5 w-3.5" />Excel</button>
        {canEdit && <>
          <button onClick={() => fileRef.current?.click()} disabled={!!busy} className={BTN}><Upload className="h-3.5 w-3.5" />Import Excel</button>
          <input ref={fileRef} type="file" accept=".xlsx" onChange={importFile} className="hidden" aria-label="Import bus chart Excel file" />
          <button onClick={() => busService.saveChartConfig(eventId, { flip: !config.flip })} className={BTN}><ArrowLeftRight className="h-3.5 w-3.5" />Swap sides</button>
          <select value={chart.rows} onChange={(e) => setRows(Number(e.target.value))} aria-label="Rows per deck" className={BTN}>
            {[3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>{n} rows</option>)}
          </select>
        </>}
      </div>

      {(unseated.length > 0 || maybe.length > 0) && (
        <div className="mb-3 rounded-xl border border-border-light bg-surface p-3">
          <SectionTitle icon={UserX} tone="red" title="Booked but not on a sofa" sub={canEdit ? 'Tap a name, then tap a sofa' : undefined}
            right={canEdit && unseated.length > 0 && <button onClick={fillFromBookings} className={BTN_ON}><Wand2 className="h-3.5 w-3.5" />Seat all</button>} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {unseated.map((p, i) => {
              const on = picked?.from === 'tray' && picked.person.name === p.name && picked.person.bookingId === p.bookingId;
              return <button key={`${p.bookingId}-${i}`} disabled={!canEdit} onClick={() => setPicked(on ? null : { from: 'tray', person: p })}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-semibold ${on ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-border-light bg-bg-base text-text-main'}`}>{p.name}</button>;
            })}
          </div>
          {maybe.map((m, i) => (
            <div key={i} className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-text-muted">
              <span><b className="font-semibold text-text-main">{m.person.name}</b> may be “{m.seated.name}” on {chart.label(m.seated.seatKey)}.</span>
              {canEdit && <button onClick={() => samePerson(m)} className="rounded-lg border border-border-light px-2.5 py-1 font-semibold text-text-main">Same person</button>}
              {canEdit && <button onClick={() => setPicked({ from: 'tray', person: m.person })} className="rounded-lg border border-border-light px-2.5 py-1 font-semibold text-text-main">Different, give a sofa</button>}
            </div>
          ))}
        </div>
      )}

      <div className="mb-2 flex items-center gap-2 rounded-xl border border-border-light bg-surface px-3 py-2 focus-within:border-primary">
        <Search className="h-4 w-4 shrink-0 text-text-muted" />
        <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a person on the bus" aria-label="Find a person on the bus"
          className="w-full bg-transparent text-[13px] font-medium text-text-main outline-none placeholder:text-text-muted" />
      </div>
      {hint && <p role="status" className={`sticky top-0 z-20 mb-2 rounded-lg px-2 py-1.5 text-[12px] font-semibold ${picked ? 'bg-[#2563EB] text-white' : 'text-text-muted'}`}>{hint}</p>}

      <div className="grid items-start gap-3 md:grid-cols-2">
        {['L', 'U'].map(d => (
          <section key={d} aria-label={DECKS[d]} className="rounded-b-xl rounded-t-[32px] border-2 border-[#8A7565] bg-surface p-2.5">
            <div className="mb-2 flex items-center justify-between border-b-2 border-[#8A7565] px-4 pb-2 pt-1 text-[14px] font-semibold text-text-main">
              {DECKS[d]}
              {d === 'L' && <svg viewBox="0 0 40 40" role="img" aria-label="Driver" className="h-7 w-7 fill-none stroke-current" strokeWidth="4"><circle cx="20" cy="20" r="16" /><circle cx="20" cy="20" r="4" /><path d="M4 18h12M24 18h12M20 24v12" /></svg>}
            </div>
            <div className="space-y-2">
              {Array.from({ length: chart.rows }, (_, i) => chart.pair(d, i + 1)).map(pair => (
                <div key={pair.join()} className="grid gap-4" style={{ gridTemplateColumns: pair.map(k => `minmax(0,${chart.seats[k].seatType === 'single_sofo' ? 1 : 1.75}fr)`).join(' ') }}>
                  {pair.map(k => <Sofa key={k} k={k} chart={chart} query={query} moving={moving} picked={picked} disabled={!canEdit} onTap={tap} />)}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {extra.length > 0 && booked.length > 0 && (
        <details className="mt-3 rounded-xl border border-border-light bg-surface p-3 text-[12px] text-text-muted">
          <summary className="cursor-pointer font-semibold text-text-main">{extra.length} on the bus chart but not in bookings</summary>
          <p className="mt-2">{extra.map(p => `${p.name} (${chart.label(p.seatKey)})`).join(', ')}</p>
        </details>
      )}

      {open && <SofaSheet key={open} k={open} chart={chart} onSave={save} onClose={() => setOpen(null)} />}
    </div>
  );
}
