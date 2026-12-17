import React, { useEffect, useMemo, useState } from 'react';
import { shortName } from '../utils/names';
import PageTitle from '../components/PageTitle';
import { createPortal } from 'react-dom';
import {
  ChevronLeft, ChevronRight, X, Plus, Check, Trash2, Music, Headphones,
  HeartHandshake, CalendarDays, Search, User, Users, Clock, MapPin, Pencil,
  CalendarRange, CalendarClock, CalendarCheck, CircleDashed, ListTodo, StickyNote, Tag, Bell, Save,
  Home, UserPlus, Loader2, CalendarX, Sparkles,
} from 'lucide-react';
import { SectionTitle, ListCard, DateBox, ActionPill, StatBox, IconTile, Label } from '../components/Kit';
import { dataService } from '../services/dataService';
import { devoteeMatches } from '../utils/search';
import AutoTextarea from '../components/AutoTextarea';
import { alertError } from '../utils/sweetAlert';
import Swal from 'sweetalert2';

const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
const iso = (d) => d.toLocaleDateString('en-CA');
const todayISO = () => iso(new Date());

// Seva categories (merged in from the Seva module).
const SEVA_CATEGORIES = ['Ghari Seva', 'Yuva Pravrutti', 'Padhramani', 'Zoli Seva', 'Satsang Visit', 'Shravan Seva', 'Other'];
const fmtTimeRange = (f, t) => [f, t].filter(Boolean).join(' – ');

// Activity types shown on the calendar.
const TYPES = {
  seva: { label: 'Seva', icon: HeartHandshake, dot: 'bg-purple-500', ring: 'ring-purple-500', text: 'text-purple-600', soft: 'bg-purple-50 dark:bg-purple-950/40' },
  bhajan: { label: 'Bhajan', icon: Music, dot: 'bg-rose-500', ring: 'ring-rose-500', text: 'text-rose-600', soft: 'bg-rose-50 dark:bg-rose-950/40' },
  katha: { label: 'Katha-Varta', icon: Headphones, dot: 'bg-violet-500', ring: 'ring-violet-500', text: 'text-violet-600', soft: 'bg-violet-50 dark:bg-violet-950/40' },
};
// The calendar module shows ONLY Seva now — Bhajan / Katha-Varta live in the
// Swadhyay module, not here. (TYPES keeps all three so any old bhajan/katha plan
// rows still render a label, but the calendar never surfaces them itself.)
const TYPE_KEYS = ['seva'];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// ── Searchable devotee picker (whose home was visited) — merged from Seva ──────
// Pick a devotee from the directory, OR type any name / place freely (e.g. a
// mandir, a hall, or someone not in the database) — the typed text is kept as the
// visited name with no devotee id. So "whose home / where" is never blocked by the
// directory.
function DevoteePicker({ value, name, onPick }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const devotees = useMemo(() => dataService.getDevotees(), []);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    // Tokenized match — find by any combination of name parts (first + last even
    // with a middle name between), mobile or DOB. Consistent across the app.
    return devotees.filter((d) => devoteeMatches(d, q)).slice(0, 8);
  }, [q, devotees]);
  const typed = q.trim();
  const showAddFree = typed.length > 0 && !results.some((d) => String(d.name || '').trim().toLowerCase() === typed.toLowerCase());
  const addFree = () => { if (!typed) return; onPick({ id: '', name: typed }); setQ(''); setOpen(false); };

  // Show the chip whenever a name is set — a free-typed place/name has no id.
  if (name) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3.5 py-2.5">
        <span className="flex items-center gap-2 text-[12.5px] font-semibold text-text-main"><User className="h-3.5 w-3.5 text-primary" /> {name}{!value && <span className="inline-flex items-center gap-0.5 rounded-md bg-bg-base px-1.5 py-0.5 text-[10px] font-semibold text-text-muted"><Pencil className="h-2.5 w-2.5" />typed</span>}</span>
        <button onClick={() => onPick(null)} className="rounded-lg p-1 text-text-muted hover:text-red-500"><X className="h-4 w-4" /></button>
      </div>
    );
  }
  return (
    <div className="relative">
      <Search className="absolute left-3 top-3 h-4 w-4 text-text-muted" />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (results.length) { onPick(results[0]); setQ(''); setOpen(false); } else addFree(); } }}
        placeholder="Search a devotee, or type any name / place"
        className="w-full rounded-xl border border-border-light bg-bg-base pl-9 pr-3 py-2.5 text-[12.5px] text-text-main focus:outline-none focus:ring-2 focus:ring-[#FF862A]" />
      {open && (results.length > 0 || showAddFree) && (
        <div className="mt-1 w-full max-h-56 overflow-y-auto rounded-xl border border-border-light bg-surface shadow-lg">
          {results.map((d) => (
            <button key={d.id} onClick={() => { onPick(d); setQ(''); setOpen(false); }}
              className="block w-full border-b border-border-light/60 px-3.5 py-2 text-left text-[12.5px] last:border-0 hover:bg-bg-base">
              <span className="inline-flex items-center gap-1 font-semibold text-text-main"><User className="h-3 w-3 text-text-muted" />{shortName(d)}</span>
              {d.mobile ? <span className="text-[11px] text-text-muted"> · {d.mobile}</span> : null}
              {d.area ? <span className="text-[11px] text-text-muted"> · <MapPin className="inline h-2.5 w-2.5 align-[-1px]" /> {d.area}</span> : null}
            </button>
          ))}
          {showAddFree && (
            <button onClick={addFree} className="flex w-full items-center gap-2 border-t border-border-light px-3.5 py-2 text-left text-[12.5px] hover:bg-bg-base">
              <Plus className="h-3.5 w-3.5 text-primary" />
              <span className="font-semibold text-text-main">Use “{typed}”</span>
              <span className="text-[11px] text-text-muted">name / place</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Add several co-sevaks who went along — merged from Seva. Companions can be
// devotees from the directory OR free-typed names (someone not in the database).
function CompanionPicker({ companions, excludeIds, onAdd, onRemove }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = React.useRef(null);
  const devotees = useMemo(() => dataService.getDevotees(), []);
  const taken = new Set([...(excludeIds || []).filter(Boolean), ...companions.map((c) => c.id)]);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return devotees.filter((d) => !taken.has(d.id) && devoteeMatches(d, q)).slice(0, 8);
    // eslint-disable-next-line
  }, [q, devotees, companions]);

  // Keep the field focused after each add so several companions can be typed in a
  // row without clicking back into the box every time.
  const refocus = () => { setQ(''); setOpen(true); setTimeout(() => { try { inputRef.current?.focus(); } catch (e) {} }, 0); };
  const addDevotee = (d) => { onAdd(d); refocus(); };
  // Add a name that isn't in the directory — stored as a free-text "guest" with a
  // stable local id so it never collides with a real devotee id.
  const addGuest = () => {
    const name = q.trim();
    if (!name) return;
    onAdd({ id: `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name });
    refocus();
  };
  // Show the "add typed name" option when something is typed and it isn't already
  // an exact match of a devotee shown in the results.
  const typed = q.trim();
  const showAddGuest = typed.length > 0 && !results.some((d) => String(d.name || '').trim().toLowerCase() === typed.toLowerCase());

  return (
    <div>
      {companions.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {companions.map((c) => (
            <span key={c.id} className="flex items-center gap-1 rounded-lg bg-purple-100 px-2 py-1 text-[11px] font-semibold text-purple-700 dark:bg-purple-950/50 dark:text-purple-300">
              <User className="h-3 w-3" />{c.name}{String(c.id).startsWith('guest-') && <span className="text-[9px] font-bold uppercase text-purple-400">guest</span>}
              <button onClick={() => onRemove(c.id)} className="text-purple-500 hover:text-red-500"><X className="h-3.5 w-3.5" /></button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-text-muted" />
        <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (results.length) addDevotee(results[0]); else if (typed) addGuest(); } }}
          placeholder="Add devotees or type a name"
          className="w-full rounded-xl border border-border-light bg-bg-base pl-9 pr-3 py-2.5 text-[12.5px] text-text-main focus:outline-none focus:ring-2 focus:ring-[#FF862A]" />
        {open && (results.length > 0 || showAddGuest) && (
          <div className="mt-1 w-full max-h-56 overflow-y-auto rounded-xl border border-border-light bg-surface shadow-lg">
            {results.map((d) => (
              <button key={d.id} onClick={() => addDevotee(d)}
                className="block w-full border-b border-border-light/60 px-3.5 py-2 text-left text-[12.5px] last:border-0 hover:bg-bg-base">
                <span className="inline-flex items-center gap-1 font-semibold text-text-main"><User className="h-3 w-3 text-text-muted" />{shortName(d)}</span>
                {d.area ? <span className="text-[11px] text-text-muted"> · <MapPin className="inline h-2.5 w-2.5 align-[-1px]" /> {d.area}</span> : null}
              </button>
            ))}
            {showAddGuest && (
              <button onClick={addGuest}
                className="flex w-full items-center gap-2 border-t border-border-light px-3.5 py-2 text-left text-[12.5px] hover:bg-bg-base">
                <UserPlus className="h-3.5 w-3.5 text-[#7c3aed] dark:text-violet-300" />
                <span className="font-semibold text-text-main">Add “{typed}”</span>
                <span className="text-[11px] text-text-muted">— not in directory</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CalendarPage({ user }) {
  const isStaff = user?.role === 'Admin' || user?.role === 'Sevak';
  const me = useMemo(() => {
    const list = dataService.getDevotees();
    let d = user?.devoteeId ? list.find((x) => x.id === user.devoteeId) : null;
    if (!d && user?.mobile) d = list.find((x) => last10(x.mobile) === last10(user.mobile));
    return d || null;
  }, [user]);
  const devoteeId = me?.id || user?.devoteeId || user?.mobile || '';
  const karyakartaName = me?.name || user?.name || '';
  const karyakartaMobile = me?.mobile || user?.mobile || '';

  const [view, setView] = useState('month'); // 'month' | 'week'
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [anchor, setAnchor] = useState(() => new Date()); // any day within the shown week
  const [seva, setSeva] = useState([]);
  const [plans, setPlans] = useState([]);
  const [openDay, setOpenDay] = useState(null); // ISO date string

  const reloadPlans = () => dataService.getPlans(devoteeId).then((p) => setPlans(p || []));
  const reloadSeva = () => dataService.getSeva({ karyakartaId: devoteeId }).then((r) => setSeva(r || []));
  // Optimistic local removal so a deleted seva disappears instantly (the server
  // delete + re-fetch happen in the background).
  const removeSevaLocal = (id) => setSeva((prev) => (prev || []).filter((s) => s.id !== id));
  const patchSevaLocal = (id, patch) => setSeva((prev) => (prev || []).map((s) => (s.id === id ? { ...s, ...patch } : s)));
  useEffect(() => {
    if (!devoteeId) return;
    reloadSeva();
    reloadPlans();
    // eslint-disable-next-line
  }, [devoteeId]);

  // Live-sync on a background data refresh so the Calendar reflects new Seva/plans
  // without needing to reopen the page.
  useEffect(() => {
    if (!devoteeId) return;
    const onRefresh = () => { reloadSeva(); reloadPlans(); };
    window.addEventListener('ac-data-refreshed', onRefresh);
    return () => { window.removeEventListener('ac-data-refreshed', onRefresh); };
    // eslint-disable-next-line
  }, [devoteeId]);

  // date -> { done:Set, planned:Set, sevaCount, plans:[], sevaList:[] }
  const byDate = useMemo(() => {
    const m = {};
    const get = (d) => (m[d] || (m[d] = { done: new Set(), planned: new Set(), sevaCount: 0, plans: [], sevaList: [] }));
    seva.forEach((s) => {
      const e = get(s.date);
      // A PLANNED seva is upcoming, not done — show it as a hollow/ring dot (via
      // `planned`), not a filled one, and don't count it as a completed visit.
      if (String(s.planned || '') === '1') e.planned.add('seva');
      else { e.done.add('seva'); e.sevaCount++; }
      e.sevaList.push(s);
    });
    plans.forEach((p) => { const e = get(p.date); e.plans.push(p); if (p.status === 'done') e.done.add(p.type); else e.planned.add(p.type); });
    return m;
  }, [seva, plans]);

  // Build the month grid.
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const lead = first.getDay();
    const out = [];
    for (let i = 0; i < lead; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(iso(new Date(year, month, d)));
    return out;
  }, [year, month]);

  // Month summary counts.
  const summary = useMemo(() => {
    const s = { seva: 0, bhajan: 0, katha: 0, planned: 0, sevaVisits: 0 };
    cells.filter(Boolean).forEach((d) => {
      const e = byDate[d]; if (!e) return;
      TYPE_KEYS.forEach((t) => { if (e.done.has(t)) s[t]++; });
      s.planned += e.planned.size;
      s.sevaVisits += e.sevaCount;
    });
    return s;
  }, [cells, byDate]);

  // Week view — the 7 ISO dates (Sun…Sat) of the week containing `anchor`.
  const weekCells = useMemo(() => {
    const start = new Date(anchor); start.setDate(start.getDate() - start.getDay()); // back to Sunday
    const out = [];
    for (let i = 0; i < 7; i++) { const d = new Date(start); d.setDate(start.getDate() + i); out.push(iso(d)); }
    return out;
  }, [anchor]);
  const weekLabel = useMemo(() => {
    const a = new Date(weekCells[0] + 'T00:00:00'), b = new Date(weekCells[6] + 'T00:00:00');
    const left = a.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    const right = b.toLocaleDateString('en-IN', a.getMonth() === b.getMonth() ? { day: 'numeric' } : { day: 'numeric', month: 'short' });
    return `${left} – ${right}, ${b.getFullYear()}`;
  }, [weekCells]);

  const shiftMonth = (delta) => setCursor(new Date(year, month + delta, 1));
  const shiftWeek = (delta) => setAnchor((a) => { const d = new Date(a); d.setDate(d.getDate() + delta * 7); return d; });
  const shiftView = (delta) => (view === 'week' ? shiftWeek(delta) : shiftMonth(delta));
  const goToday = () => { const d = new Date(); setCursor(new Date(d.getFullYear(), d.getMonth(), 1)); setAnchor(new Date()); };
  const headingLabel = view === 'week' ? weekLabel : monthLabel;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTitle emoji={<CalendarDays className="h-[18px] w-[18px] text-[#C2620F] dark:text-orange-300" />} title={headingLabel} sub={<span className="inline-flex items-center gap-1"><HeartHandshake className="h-3 w-3" /> Seva calendar</span>} />
        <div className="flex items-center gap-2">
          {/* Month / Week toggle */}
          <div className="inline-flex rounded-lg border border-border-light bg-bg-base p-0.5 text-[12px] font-semibold">
            {['month', 'week'].map((v) => (
              <button key={v} onClick={() => setView(v)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 capitalize transition-colors ${view === v ? 'bg-surface text-primary shadow-sm' : 'text-text-muted hover:text-text-main'}`}>{v === 'month' ? <CalendarDays className="h-3.5 w-3.5" /> : <CalendarRange className="h-3.5 w-3.5" />}{v}</button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => shiftView(-1)} aria-label="Previous" className="grid h-8 w-8 place-items-center rounded-lg border border-border-light bg-surface text-text-main hover:border-primary"><ChevronLeft className="h-4 w-4" /></button>
            <button onClick={goToday} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-light bg-surface px-2.5 text-[12px] font-semibold text-text-main hover:border-primary"><CalendarCheck className="h-3.5 w-3.5 text-primary" />Today</button>
            <button onClick={() => shiftView(1)} aria-label="Next" className="grid h-8 w-8 place-items-center rounded-lg border border-border-light bg-surface text-text-main hover:border-primary"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {TYPE_KEYS.map((t) => (
          <span key={t} className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
            <span className={`h-2 w-2 rounded-full ${TYPES[t].dot}`} />{React.createElement(TYPES[t].icon, { className: `h-3 w-3 ${TYPES[t].text}` })} {TYPES[t].label}
          </span>
        ))}
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
          <span className="h-2 w-2 rounded-full ring-2 ring-text-muted bg-transparent" /><CircleDashed className="h-3 w-3" /> Planned
        </span>
      </div>

      {/* Calendar + below-content: two columns on desktop, stacked on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-6 lg:items-start">
      {/* Calendar grid */}
      <div className="mt-4 rounded-xl border border-border-light bg-surface p-3 shadow-xs">
        {view === 'week' ? (
          /* Week view — one roomy card per day with the seva/plans listed in full. */
          <div className="space-y-2">
            {weekCells.map((d) => {
              const e = byDate[d];
              const isToday = d === todayISO();
              const dt = new Date(d + 'T00:00:00');
              const sevaList = e?.sevaList || [];
              const planned = (e?.plans || []).filter((p) => p.status !== 'done');
              return (
                <button key={d} onClick={() => setOpenDay(d)}
                  className={`flex w-full items-stretch gap-3 rounded-xl border p-2.5 text-left transition-colors hover:bg-bg-base ${isToday ? 'border-primary bg-primary/5' : 'border-border-light bg-surface'}`}>
                  <div className={`flex w-11 shrink-0 flex-col items-center justify-center rounded-lg ${isToday ? 'bg-primary text-white' : 'bg-bg-base text-text-main'}`}>
                    <span className="text-[10px] font-medium uppercase">{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                    <span className="text-[16px] font-semibold leading-none">{dt.getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1 py-0.5">
                    {sevaList.length === 0 && planned.length === 0 && <p className="flex items-center gap-1 text-[12px] text-text-muted"><CalendarX className="h-3.5 w-3.5" />No seva</p>}
                    {sevaList.map((s) => {
                      const isPlanned = String(s.planned || '') === '1';
                      return (
                        <p key={s.id} className={`flex items-center gap-1.5 truncate text-[12px] font-semibold ${isPlanned ? 'text-amber-700 dark:text-amber-300' : 'text-purple-700 dark:text-purple-300'}`}>
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${isPlanned ? 'bg-transparent ring-[1.5px] ring-amber-500' : 'bg-purple-500'}`} />
                          {isPlanned ? <CircleDashed className="h-3 w-3 shrink-0" /> : <HeartHandshake className="h-3 w-3 shrink-0" />}
                          {isPlanned ? 'Planned: ' : ''}{s.visitedName || s.category || 'Seva'}{fmtTimeRange(s.fromTime, s.toTime) ? ` · ${fmtTimeRange(s.fromTime, s.toTime)}` : ''}
                        </p>
                      );
                    })}
                    {planned.map((p) => (
                      <p key={p.id} className="flex items-center gap-1.5 truncate text-[12px] font-medium text-text-muted">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-transparent ring-[1.5px] ring-purple-400" /><ListTodo className="h-3 w-3 shrink-0" />
                        Planned: {(TYPES[p.type]?.label) || p.type}{p.note ? ` — ${p.note}` : ''}
                      </p>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((w, i) => <div key={i} className="py-1 text-center text-[11px] font-semibold text-text-muted">{w}</div>)}
          {cells.map((d, i) => {
            if (!d) return <div key={i} />;
            const e = byDate[d];
            const isToday = d === todayISO();
            const dayNum = +d.slice(8, 10);
            return (
              <button key={i} onClick={() => setOpenDay(d)}
                className={`relative flex aspect-square flex-col items-center justify-start rounded-xl p-1 transition-colors hover:bg-bg-base ${isToday ? 'bg-primary/10 ring-1 ring-primary' : ''}`}>
                <span className={`text-[12px] font-semibold ${isToday ? 'text-primary' : 'text-text-main'}`}>{dayNum}</span>
                {e && (
                  <span className="mt-auto mb-0.5 flex items-center gap-0.5">
                    {TYPE_KEYS.map((t) => {
                      if (e.done.has(t)) return <span key={t} className={`h-1.5 w-1.5 rounded-full ${TYPES[t].dot}`} />;
                      if (e.planned.has(t)) return <span key={t} className={`h-1.5 w-1.5 rounded-full bg-transparent ring-[1.5px] ${TYPES[t].ring}`} />;
                      return null;
                    })}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        )}
      </div>

      <div>
      {/* Month summary */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {TYPE_KEYS.map((t) => {
          const value = t === 'seva' ? summary.sevaVisits : summary[t];
          const unit = t === 'seva' ? 'visits this month' : 'days this month';
          return (
            <StatBox key={t} icon={TYPES[t].icon} tone="purple" label={`${TYPES[t].label} · ${unit}`} value={value} />
          );
        })}
        <StatBox icon={CalendarClock} tone="amber" label="Planned · upcoming / to do" value={summary.planned} />
      </div>

      {/* Upcoming — presentational list of the next days that have seva / plans */}
      {(() => {
        const today = todayISO();
        const rows = [];
        Object.keys(byDate).filter((d) => d >= today).sort().forEach((d) => {
          const e = byDate[d];
          (e.sevaList || []).forEach((sv) => { const pl = String(sv.planned || '') === '1'; rows.push({ key: `s-${sv.id}`, date: d, title: sv.visitedName || sv.category || 'Seva', time: fmtTimeRange(sv.fromTime, sv.toTime), planned: pl, tag: sv.category || 'Seva', tone: pl ? 'amber' : 'purple', icon: HeartHandshake }); });
          (e.plans || []).forEach((p) => rows.push({ key: `p-${p.id}`, date: d, title: (TYPES[p.type]?.label) || p.type, time: p.note || '', planned: p.status !== 'done', tag: p.status === 'done' ? 'Done' : 'Planned', tone: p.status === 'done' ? 'green' : 'amber', icon: TYPES[p.type]?.icon || ListTodo }));
        });
        const list = rows.slice(0, 8);
        return (
          <div className="mt-4">
            <SectionTitle icon={CalendarClock} tone="orange" title="Upcoming" sub={list.length ? `${rows.length} item${rows.length === 1 ? '' : 's'} ahead` : 'Nothing planned yet'} className="mb-2" />
            {list.length === 0 ? (
              <div className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-light bg-surface px-3 py-5 text-[12px] text-text-muted">
                <Sparkles className="h-3.5 w-3.5" /> Tap a day to plan a seva visit
              </div>
            ) : (
              <ListCard>
                {list.map((row) => {
                  const RowIcon = row.icon;
                  return (
                    <div key={row.key} role="button" tabIndex={0} onClick={() => setOpenDay(row.date)} className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left hover:bg-surface-hover">
                      <DateBox date={row.date} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 truncate text-[12.5px] font-medium text-text-main"><RowIcon className="h-3.5 w-3.5 shrink-0 text-text-muted" /><span className="truncate">{row.title}</span></span>
                        {row.time && <span className="flex items-center gap-1 truncate text-[11px] text-text-muted"><Clock className="h-3 w-3 shrink-0" /><span className="truncate">{row.time}</span></span>}
                      </span>
                      <ActionPill tone={row.tone} icon={row.planned ? CircleDashed : Tag} onClick={() => setOpenDay(row.date)}>{row.tag}</ActionPill>
                    </div>
                  );
                })}
              </ListCard>
            )}
          </div>
        );
      })()}
      </div>
      </div>

      {openDay && (
        <DaySheet
          date={openDay}
          data={byDate[openDay]}
          devoteeId={devoteeId}
          isStaff={isStaff}
          karyakartaName={karyakartaName}
          karyakartaMobile={karyakartaMobile}
          onClose={() => setOpenDay(null)}
          onChanged={reloadPlans}
          onChangedSeva={reloadSeva}
          onRemoveSeva={removeSevaLocal}
          onPatchSeva={patchSevaLocal}
        />
      )}
    </div>
  );
}

// Bottom sheet for a single day: done activities, logged Seva (+ full Seva logging
// for staff — merged from the Seva module), plans, and quick-add.
function DaySheet({ date, data, devoteeId, isStaff, karyakartaName, karyakartaMobile, onClose, onChanged, onChangedSeva, onRemoveSeva, onPatchSeva }) {
  const [type, setType] = useState('seva');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(''); // 'planned' | 'done'
  const [justSaved, setJustSaved] = useState('');
  const isPast = date < todayISO();
  const dLabel = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const plans = (data?.plans || []);
  const sevaList = (data?.sevaList || []);

  // ── Full Seva logging (merged from the Seva module) ──────────────────────────
  const isFuture = date > todayISO();
  // A seva on a FUTURE day defaults to "planned" (everyone included gets a reminder
  // the evening before and the morning of); today/past default to a done log.
  const emptySeva = { id: '', fromTime: '', toTime: '', category: '', work: '', visitedId: '', visitedName: '', companions: [], planned: isFuture };
  const [sevaForm, setSevaForm] = useState(emptySeva);
  const [sevaOpen, setSevaOpen] = useState(false);
  const [sevaSaving, setSevaSaving] = useState(false);
  const [sevaSaved, setSevaSaved] = useState(false);
  const setS = (k, v) => setSevaForm((f) => ({ ...f, [k]: v }));

  const flashSaved = (what) => { setJustSaved(what); setTimeout(() => setJustSaved(''), 2200); };

  const add = async (status) => {
    setBusy(true); setPending(status);
    try {
      await dataService.savePlan({ devoteeId, date, type, note: note.trim(), status });
      setNote(''); await onChanged();
      flashSaved(status);
    } catch (e) { alertError('Could not save', e.message || 'Try again.'); }
    finally { setBusy(false); setPending(''); }
  };
  const toggleDone = async (p) => { setBusy(true); try { await dataService.savePlan({ ...p, status: p.status === 'done' ? 'planned' : 'done' }); await onChanged(); } finally { setBusy(false); } };
  const del = async (p) => { setBusy(true); try { await dataService.deletePlan(p.id); await onChanged(); } finally { setBusy(false); } };

  const saveSeva = async () => {
    // "Whose home" is only compulsory for home-visit sevas. Some sevas have no home
    // visit at all (e.g. Ghari Seva) — for those, picking a category is enough, so the
    // record is still meaningful without forcing an irrelevant devotee.
    if (!sevaForm.visitedId && !String(sevaForm.visitedName || '').trim() && !sevaForm.category) { alertError('Whose home — or category?', 'Pick/type the devotee or place you visited, or choose a seva category (e.g. Ghari Seva) if there was no home visit.'); return; }
    // A planned seva may not have a "what did you do" yet — only require it for a done log.
    if (!sevaForm.planned && !sevaForm.work.trim()) { alertError('What did you do?', 'Describe the seva you did.'); return; }
    setSevaSaving(true);
    try {
      await dataService.saveSeva({
        ...sevaForm, date,
        companionsJson: JSON.stringify(sevaForm.companions || []),
        karyakartaId: devoteeId, karyakartaName, karyakartaMobile,
        planned: sevaForm.planned ? '1' : '',
      });
      setSevaSaved(true); setSevaForm(emptySeva);
      await onChangedSeva();
      setTimeout(() => { setSevaSaved(false); setSevaOpen(false); }, 1600);
    } catch (e) { alertError('Could not save', e.message || 'Try again.'); }
    finally { setSevaSaving(false); }
  };

  const editSeva = (s) => {
    let comps = [];
    try { comps = JSON.parse(s.companionsJson || '[]'); } catch (e) { comps = []; }
    setSevaForm({
      id: s.id, fromTime: s.fromTime || '', toTime: s.toTime || '',
      category: s.category || '', work: s.work || '',
      visitedId: s.visitedId || '', visitedName: s.visitedName || '',
      companions: Array.isArray(comps) ? comps : [],
      planned: String(s.planned || '') === '1',
    });
    setSevaOpen(true);
  };

  // Mark a planned seva as done — clears the `planned` flag (so it stops reminding)
  // and keeps it in the day's log. Re-sends the full row so nothing is lost.
  const markSevaDone = (s) => {
    // Optimistic: flip to done immediately, save on the server in the background.
    onPatchSeva?.(s.id, { planned: '' });
    dataService.saveSeva({
      id: s.id, date: s.date, fromTime: s.fromTime || '', toTime: s.toTime || '',
      category: s.category || '', work: s.work || '', visitedId: s.visitedId || '', visitedName: s.visitedName || '',
      companionsJson: s.companionsJson || '[]',
      karyakartaId: s.karyakartaId || devoteeId, karyakartaName: s.karyakartaName || karyakartaName, karyakartaMobile: s.karyakartaMobile || karyakartaMobile,
      planned: '',
    }).catch((e) => { alertError('Could not update', e.message || 'Try again.'); onChangedSeva?.(); });
  };

  const delSeva = async (s) => {
    const res = await Swal.fire({
      icon: 'warning', title: 'Delete this seva entry?',
      html: `<div style="text-align:left;font-size:14px"><b>${(s.visitedName || 'Seva').replace(/</g, '&lt;')}</b><br>${fmtTimeRange(s.fromTime, s.toTime) || ''}</div>`,
      showCancelButton: true, confirmButtonText: 'Delete', confirmButtonColor: '#dc2626', cancelButtonText: 'Cancel',
      customClass: { popup: 'rounded-xl font-sans', confirmButton: 'rounded-xl px-6 py-2.5 font-bold', cancelButton: 'rounded-xl px-6 py-2.5 font-bold' },
    });
    if (!res.isConfirmed) return;
    // Optimistic: remove it from the UI immediately, then delete on the server in
    // the background. If the delete fails, re-fetch to restore the true state.
    onRemoveSeva?.(s.id);
    dataService.deleteSeva(s.id).catch((e) => { alertError('Could not delete', e.message || 'Try again.'); onChangedSeva?.(); });
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 backdrop-blur-[1px] sm:items-center" onClick={onClose}>
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border-light px-5 py-4">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold text-text-main"><IconTile icon={CalendarDays} tone="orange" size="sm" />{dLabel}</h2>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-xl text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
        </div>

        <div className="overflow-y-auto px-5 py-4">
          {/* Done summary chips */}
          {data && data.sevaCount > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2 py-1 text-[11px] font-semibold text-purple-600 dark:bg-purple-950/40 dark:text-purple-300"><HeartHandshake className="h-3 w-3" /> {data.sevaCount} seva</span>
            </div>
          )}

          {/* Seva done this day — with the visited devotee, karyakarta and companions */}
          {sevaList.length > 0 && (
            <div className="mb-3 space-y-1.5">
              <Label icon={HeartHandshake}>Seva this day</Label>
              {sevaList.map((s) => {
                let comps = [];
                try { comps = JSON.parse(s.companionsJson || '[]'); } catch (e) { /* ignore */ }
                const time = fmtTimeRange(s.fromTime, s.toTime);
                const planned = String(s.planned || '') === '1';
                const mine = (isStaff || String(s.karyakartaId) === String(devoteeId));
                return (
                  <div key={s.id} className={`rounded-xl border px-3 py-2 ${planned ? 'border-dashed border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/20' : 'border-purple-200 bg-purple-50 dark:border-purple-900 dark:bg-purple-950/30'}`}>
                    <div className="flex items-center gap-1.5">
                      <MapPin className={`h-3.5 w-3.5 shrink-0 ${planned ? 'text-amber-600' : 'text-purple-600'}`} />
                      <p className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-text-main">{s.visitedName || s.category || 'Seva'}</p>
                      {planned && <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-amber-700 dark:text-amber-300"><CircleDashed className="h-2.5 w-2.5" />Planned</span>}
                      {s.category && <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-primary"><Tag className="h-2.5 w-2.5" />{s.category}</span>}
                      {mine && (
                        <>
                          {planned && <button onClick={() => markSevaDone(s)} className="shrink-0 rounded-lg p-1 text-text-muted hover:text-emerald-600" title="Mark done"><Check className="h-3.5 w-3.5" /></button>}
                          <button onClick={() => editSeva(s)} className="shrink-0 rounded-lg p-1 text-text-muted hover:text-primary" title="Edit"><Pencil className="h-3.5 w-3.5" /></button>
                          <button onClick={() => delSeva(s)} className="shrink-0 rounded-lg p-1 text-text-muted hover:text-red-500" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                        </>
                      )}
                    </div>
                    {time && <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-text-muted"><Clock className="h-3 w-3" /> {time}</p>}
                    {s.work && <p className="mt-0.5 flex items-start gap-1 whitespace-pre-wrap text-[12px] text-text-main/90"><StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-text-muted" /><span>{s.work}</span></p>}
                    <div className="mt-1 flex flex-wrap gap-1">
                      {s.karyakartaName && <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-900/60 dark:text-purple-200 inline-flex items-center gap-0.5"><User className="h-2.5 w-2.5" /> {s.karyakartaName}</span>}
                      {comps.map((c) => (
                        <span key={c.id || c.name} className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-900/60 dark:text-purple-200 inline-flex items-center gap-0.5"><Users className="h-2.5 w-2.5" /> {c.name}</span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Plans list */}
          {plans.length > 0 && (
            <div className="mb-3 space-y-1.5">
              {plans.map((p) => {
                const T = TYPES[p.type] || {};
                return (
                  <div key={p.id} className="flex items-center gap-2 rounded-xl border border-border-light bg-bg-base px-3 py-2">
                    <button onClick={() => toggleDone(p)} disabled={busy}
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${p.status === 'done' ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-border-light text-transparent'}`}>
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`flex items-center gap-1 text-[12.5px] font-semibold ${p.status === 'done' ? 'text-emerald-600 dark:text-emerald-400' : 'text-text-main'}`}>{T.icon ? <T.icon className="h-3.5 w-3.5" /> : <ListTodo className="h-3.5 w-3.5" />}{T.label || p.type}</p>
                      {p.note && <p className="flex items-center gap-1 truncate text-[11px] text-text-muted"><StickyNote className="h-3 w-3 shrink-0" /><span className="truncate">{p.note}</span></p>}
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold ${p.status === 'done' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'}`}>{p.status === 'done' ? <CalendarCheck className="h-2.5 w-2.5" /> : <CircleDashed className="h-2.5 w-2.5" />}{p.status === 'done' ? 'DONE' : 'PLANNED'}</span>
                    <button onClick={() => del(p)} disabled={busy} className="shrink-0 rounded-lg p-1 text-text-muted hover:text-red-500"><Trash2 className="h-4 w-4" /></button>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Log Seva (staff) — the full Seva module, merged in ──────────────── */}
          {isStaff && (
            <div className="mb-3">
              {!sevaOpen ? (
                <button onClick={() => { setSevaForm(emptySeva); setSevaOpen(true); }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#7c3aed] to-[#9333ea] py-2.5 text-[13px] font-semibold text-white shadow-md transition-transform active:scale-[0.99]">
                  <HeartHandshake className="h-4 w-4" /> {isFuture ? 'Plan a Seva visit' : 'Log a Seva visit'}
                </button>
              ) : (
                <div className="space-y-3 rounded-xl border border-purple-200 bg-purple-50/60 p-3 dark:border-purple-900 dark:bg-purple-950/20">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-text-main"><HeartHandshake className="h-3.5 w-3.5 text-[#7c3aed] dark:text-violet-300" /> {sevaForm.id ? 'Edit Seva' : (sevaForm.planned ? 'Plan Seva' : 'Log Seva')}</p>
                    <button onClick={() => { setSevaOpen(false); setSevaForm(emptySeva); }} className="rounded-lg p-1 text-text-muted hover:text-red-500"><X className="h-4 w-4" /></button>
                  </div>

                  {/* Planned toggle — a planned seva reminds everyone included (creator +
                      companions) the evening before and the morning of. */}
                  <button type="button" onClick={() => setS('planned', !sevaForm.planned)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${sevaForm.planned ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30' : 'border-border-light bg-bg-base'}`}>
                    <span className="flex min-w-0 items-center gap-2">
                      <IconTile icon={Bell} tone="amber" size="xs" />
                      <span className="min-w-0">
                      <span className="block text-[12px] font-semibold text-text-main">Planned seva (send reminders)</span>
                      <span className="block text-[10px] text-text-muted">Reminds everyone included the evening before &amp; that morning</span>
                      </span>
                    </span>
                    <span className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${sevaForm.planned ? 'bg-amber-500' : 'bg-border-light'}`}>
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${sevaForm.planned ? 'left-[18px]' : 'left-0.5'}`} />
                    </span>
                  </button>

                  <div>
                    <label className="mb-1 flex flex-wrap items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Home className="h-3 w-3" /> Whose home did you visit? <span className="font-medium normal-case text-text-muted/70">(optional for Ghari Seva etc.)</span></label>
                    <DevoteePicker value={sevaForm.visitedId} name={sevaForm.visitedName} onPick={(d) => { setS('visitedId', d?.id || ''); setS('visitedName', d?.name || ''); }} />
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Users className="h-3 w-3" /> Who went with you? (optional)</label>
                    <CompanionPicker
                      companions={sevaForm.companions}
                      excludeIds={[devoteeId, sevaForm.visitedId]}
                      onAdd={(d) => { if (!sevaForm.companions.some((c) => c.id === d.id)) setS('companions', [...sevaForm.companions, { id: d.id, name: d.name }]); }}
                      onRemove={(id) => setS('companions', sevaForm.companions.filter((c) => c.id !== id))}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Clock className="h-3 w-3" /> From</label>
                      <input type="time" value={sevaForm.fromTime} onChange={(e) => setS('fromTime', e.target.value)}
                        className="w-full rounded-lg border border-border-light bg-bg-base px-2.5 py-2 text-[12.5px] text-text-main focus:outline-none focus:ring-2 focus:ring-[#FF862A]" />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Clock className="h-3 w-3" /> To</label>
                      <input type="time" value={sevaForm.toTime} onChange={(e) => setS('toTime', e.target.value)}
                        className="w-full rounded-lg border border-border-light bg-bg-base px-2.5 py-2 text-[12.5px] text-text-main focus:outline-none focus:ring-2 focus:ring-[#FF862A]" />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Tag className="h-3 w-3" /> Type of seva</label>
                    <div className="flex flex-wrap gap-1.5">
                      {SEVA_CATEGORIES.map((c) => (
                        <button key={c} onClick={() => setS('category', sevaForm.category === c ? '' : c)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${sevaForm.category === c ? 'border-primary bg-primary text-white' : 'border-border-light bg-bg-base text-text-muted'}`}>
                          {sevaForm.category === c ? <Check className="h-3 w-3" /> : <Tag className="h-3 w-3" />}{c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><StickyNote className="h-3 w-3" /> What did you do?</label>
                    <AutoTextarea value={sevaForm.work} onChange={(e) => setS('work', e.target.value)} minRows={2} placeholder="e.g. Ghar sabha, gift, invited for Yuva Sabha…"
                      className="w-full rounded-xl border border-border-light bg-bg-base px-3 py-2.5 text-[12.5px] text-text-main focus:outline-none focus:ring-2 focus:ring-[#FF862A]" />
                  </div>

                  <button onClick={saveSeva} disabled={sevaSaving}
                    className={`flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-semibold text-white shadow-md transition-all active:scale-[0.99] disabled:opacity-60 ${sevaSaved ? 'bg-emerald-500' : 'bg-gradient-to-r from-[#7c3aed] to-[#9333ea]'}`}>
                    {sevaSaved ? <><Check className="h-4 w-4" /> Seva saved!</> : sevaSaving ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : <><Save className="h-4 w-4" /> {sevaForm.id ? 'Update Seva' : 'Save Seva'}</>}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Quick plan / mark done */}
          <div className="rounded-xl border border-border-light bg-bg-base p-3">
            <Label icon={ListTodo} className="mb-2">Plan / mark an activity</Label>
            <div className="mb-2 flex gap-1.5">
              {TYPE_KEYS.map((t) => (
                <button key={t} onClick={() => setType(t)}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[12px] font-semibold transition-colors ${type === t ? `${TYPES[t].dot} text-white` : `${TYPES[t].soft} ${TYPES[t].text}`}`}>
                  {React.createElement(TYPES[t].icon, { className: 'h-3.5 w-3.5' })}{TYPES[t].label}
                </button>
              ))}
            </div>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional) — e.g. at Nikunjbhai's home"
              className="mb-2 w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main focus:outline-none focus:ring-2 focus:ring-[#FF862A]" />
            <div className="flex gap-2">
              <button onClick={() => add('planned')} disabled={busy}
                className="flex-1 rounded-lg border border-primary bg-surface py-2 text-[12.5px] font-semibold text-primary transition-colors disabled:opacity-60">
                {pending === 'planned' ? <><span className="mr-1 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent align-[-2px]" />Saving…</>
                  : justSaved === 'planned' ? <><Check className="mr-1 inline h-4 w-4" />Planned!</>
                  : <><Plus className="mr-1 inline h-4 w-4" />Plan it</>}
              </button>
              {isPast || date === todayISO() ? (
                <button onClick={() => add('done')} disabled={busy}
                  className="flex-1 rounded-lg bg-emerald-500 py-2 text-[12.5px] font-semibold text-white transition-colors disabled:opacity-60">
                  {pending === 'done' ? <><span className="mr-1 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent align-[-2px]" />Saving…</>
                    : justSaved === 'done' ? <><Check className="mr-1 inline h-4 w-4" />Marked done!</>
                    : <><Check className="mr-1 inline h-4 w-4" />Mark done</>}
                </button>
              ) : null}
            </div>
            {justSaved && (
              <div className="mt-2 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-1.5 text-[11.5px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Check className="h-3.5 w-3.5" /> Saved to {dLabel.split(',')[0]} — it's in your list above.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
