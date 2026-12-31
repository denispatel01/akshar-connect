import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Users, Plus, Upload, Download, Search, X, Pencil, Trash2, ChevronRight, ChevronLeft,
  PartyPopper, User, Phone, CalendarDays, MapPin, Save, UserCheck, Bus, Home, Hash,
} from 'lucide-react';
import PageTitle from '../components/PageTitle';
import { IconTile, SectionTitle, StatBox, DateBox, Label } from '../components/Kit';
import { regService, MEMBER_TYPES, TRAVEL_TYPES } from '../services/regService';
import { readRegistrationExcel, downloadRegistrationExcel } from '../utils/regExcel';
import { alertError, alertSuccess, confirmDialog } from '../utils/sweetAlert';
import { isAdminRole, isSevakRole } from '../utils/navItems';

// Colour-blind-safe accents: distinct saturated hues + an always-present text label,
// on a light surface. Bus = indigo, Self = amber.
const ACCENT = '#7C3AED';          // Samaiyo module accent (indigo-violet)
const TRAVEL_ACCENT = { bus: '#4F46E5', self: '#D97706' };
const TRAVEL_ICON = { bus: Bus, self: Home };

const todayStr = () => new Date().toISOString().slice(0, 10);
const BTN = 'inline-flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-3 py-2 text-[12px] font-semibold text-text-main active:scale-95 disabled:opacity-50';
const BTN_ON = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold text-white active:scale-95 disabled:opacity-50';

// ───────────────────────── Sync indicator ───────────────────────────────────
function SyncStrip() {
  const [pending, setPending] = useState(regService.pendingCount());
  useEffect(() => {
    const on = () => setPending(regService.pendingCount());
    window.addEventListener('ac-reg-synced', on); window.addEventListener('ac-reg-changed', on);
    return () => { window.removeEventListener('ac-reg-synced', on); window.removeEventListener('ac-reg-changed', on); };
  }, []);
  if (!pending) return null;
  return <span className="rounded-full bg-amber-100 px-2 py-1 text-[10.5px] font-semibold text-amber-700">{pending} to sync</span>;
}

// ───────────────────────── Event form ───────────────────────────────────────
function EventForm({ event, onSaved, onCancel }) {
  const [title, setTitle] = useState(event?.title || '');
  const [date, setDate] = useState(event?.date || todayStr());
  const [venue, setVenue] = useState(event?.venue || '');
  const [remarks, setRemarks] = useState(event?.remarks || '');
  const save = () => {
    if (!title.trim()) { alertError('Title needed', 'Give the occasion a name.'); return; }
    const ev = regService.saveEvent({ id: event?.id, title: title.trim(), date, venue: venue.trim(), remarks: remarks.trim() });
    onSaved?.(ev);
  };
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={onCancel}>
      <div className="w-full max-w-md rounded-t-2xl bg-surface p-4 shadow-2xl sm:rounded-2xl" onMouseDown={e => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-text-main"><IconTile icon={event ? Pencil : Plus} tone="purple" size="sm" />{event ? 'Edit event' : 'New event'}</h2>
          <button onClick={onCancel} className="grid h-9 w-9 place-items-center rounded-full text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <Label icon={PartyPopper}>Occasion title</Label>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Amrut Mahotsav 2027 — Bhavnagar"
              className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label icon={CalendarDays}>Date</Label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)}
                className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
            </div>
            <div>
              <Label icon={MapPin}>Venue</Label>
              <input value={venue} onChange={e => setVenue(e.target.value)} placeholder="City / place"
                className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
            </div>
          </div>
          <div>
            <Label icon={Pencil}>Remarks</Label>
            <input value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Optional"
              className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <button onClick={onCancel} className={`flex-1 ${BTN} justify-center`}><X className="h-4 w-4" />Cancel</button>
          <button onClick={save} className="flex-[1.4] justify-center rounded-lg py-2 text-[12.5px] font-semibold text-white active:scale-95" style={{ background: ACCENT }}><Save className="mr-1.5 inline h-4 w-4" />Save</button>
        </div>
      </div>
    </div>, document.body);
}

// ───────────────────────── Person form ──────────────────────────────────────
function PersonForm({ eventId, person, onSaved, onCancel }) {
  const [f, setF] = useState({
    name: person?.name || '', age: person?.age || '', mobile: person?.mobile || '',
    karyakarta: person?.karyakarta || '', memberType: person?.memberType || 'self',
    travel: person?.travel || 'self', registeredBy: person?.registeredBy || '',
  });
  const set = (k, v) => setF(s => ({ ...s, [k]: v }));
  const save = () => {
    if (!f.name.trim()) { alertError('Name needed', 'Enter the person\u2019s name.'); return; }
    regService.savePerson({ id: person?.id, eventId, groupId: person?.groupId, ...f, name: f.name.trim() });
    onSaved?.();
  };
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={onCancel}>
      <div className="w-full max-w-md rounded-t-2xl bg-surface p-4 shadow-2xl sm:rounded-2xl" onMouseDown={e => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-text-main"><IconTile icon={person ? Pencil : Plus} tone="purple" size="sm" />{person ? 'Edit person' : 'Add person'}</h2>
          <button onClick={onCancel} className="grid h-9 w-9 place-items-center rounded-full text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <Label icon={User}>Name</Label>
            <input value={f.name} onChange={e => set('name', e.target.value)} autoFocus
              className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label icon={Hash}>Age</Label>
              <input value={f.age} onChange={e => set('age', e.target.value)} inputMode="numeric"
                className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
            </div>
            <div>
              <Label icon={Phone}>Mobile</Label>
              <input value={f.mobile} onChange={e => set('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric"
                className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
            </div>
          </div>
          <div>
            <Label icon={UserCheck}>Karyakarta</Label>
            <input value={f.karyakarta} onChange={e => set('karyakarta', e.target.value)}
              className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
          </div>
          <div>
            <Label icon={Users}>Registered by (group)</Label>
            <input value={f.registeredBy} onChange={e => set('registeredBy', e.target.value)} placeholder="Group head name"
              className="w-full rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[13px] text-text-main outline-none focus:border-primary" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label icon={User}>Type</Label>
              <div className="flex gap-1.5">
                {Object.entries(MEMBER_TYPES).map(([k, lbl]) => (
                  <button key={k} onClick={() => set('memberType', k)} className={`flex-1 rounded-lg border py-2 text-[12px] font-semibold ${f.memberType === k ? 'border-transparent text-white' : 'border-border-light text-text-muted'}`} style={f.memberType === k ? { background: ACCENT } : {}}>{lbl}</button>
                ))}
              </div>
            </div>
            <div>
              <Label icon={Bus}>Travel</Label>
              <div className="flex gap-1.5">
                {Object.entries(TRAVEL_TYPES).map(([k, lbl]) => (
                  <button key={k} onClick={() => set('travel', k)} className={`flex-1 rounded-lg border py-2 text-[12px] font-semibold ${f.travel === k ? 'border-transparent text-white' : 'border-border-light text-text-muted'}`} style={f.travel === k ? { background: TRAVEL_ACCENT[k] } : {}}>{lbl}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <button onClick={onCancel} className={`flex-1 ${BTN} justify-center`}><X className="h-4 w-4" />Cancel</button>
          <button onClick={save} className="flex-[1.4] justify-center rounded-lg py-2 text-[12.5px] font-semibold text-white active:scale-95" style={{ background: ACCENT }}><Save className="mr-1.5 inline h-4 w-4" />Save</button>
        </div>
      </div>
    </div>, document.body);
}

// ───────────────────────── Travel badge ─────────────────────────────────────
function TravelBadge({ travel }) {
  const Icon = TRAVEL_ICON[travel] || Home;
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white" style={{ background: TRAVEL_ACCENT[travel] }}>
      <Icon className="h-3 w-3" />{TRAVEL_TYPES[travel]}
    </span>
  );
}

// ───────────────────────── Event detail ─────────────────────────────────────
function EventDetail({ eventId, canEdit, onBack }) {
  const [, setTick] = useState(0);
  const refresh = () => setTick(t => t + 1);
  useEffect(() => {
    const on = () => refresh();
    window.addEventListener('ac-reg-changed', on); window.addEventListener('ac-reg-synced', on);
    return () => { window.removeEventListener('ac-reg-changed', on); window.removeEventListener('ac-reg-synced', on); };
  }, []);

  const event = regService.getEventById(eventId);
  const groups = regService.getGroups(eventId);
  const stats = regService.eventStats(eventId);
  const karyakartas = regService.searchKaryakartas(eventId);

  const [q, setQ] = useState('');
  const [travelFilter, setTravelFilter] = useState('all'); // all | bus | self
  const [kkFilter, setKkFilter] = useState('all');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return groups
      .map(g => ({ ...g, members: g.members.filter(m =>
        (travelFilter === 'all' || m.travel === travelFilter) &&
        (kkFilter === 'all' || m.karyakarta === kkFilter) &&
        (!needle || m.name.toLowerCase().includes(needle) || (m.mobile || '').includes(needle) || (m.karyakarta || '').toLowerCase().includes(needle))) }))
      .filter(g => g.members.length);
  }, [groups, q, travelFilter, kkFilter]);
  const shownCount = shown.reduce((n, g) => n + g.members.length, 0);

  const importFile = (e) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setBusy(true);
    (async () => {
      try {
        const data = await readRegistrationExcel(file);
        const added = regService.addPeople(eventId, data.people);
        alertSuccess('Imported', `${added} people in ${data.groups} groups added.${data.skipped ? ` ${data.skipped} blank rows skipped.` : ''}`);
      } catch (err) { alertError('Could not import', err.message); }
      finally { setBusy(false); refresh(); }
    })();
  };

  const exportFile = async () => {
    setBusy(true);
    try { await downloadRegistrationExcel(event, groups); }
    catch (err) { alertError('Could not export', err.message); }
    finally { setBusy(false); }
  };

  const removePerson = async (p) => {
    const ok = await confirmDialog({ title: 'Remove person?', text: `Remove ${p.name} from this registration?`, confirmText: 'Remove', danger: true });
    if (ok) regService.deletePerson(p.id);
  };

  if (!event) return <div className="mx-auto max-w-2xl p-4"><button onClick={onBack} className={BTN}><ChevronLeft className="h-4 w-4" />Back</button><p className="mt-4 text-[13px] text-text-muted">Event not found.</p></div>;

  return (
    <div className="mx-auto max-w-3xl p-3 sm:p-4">
      <button onClick={onBack} className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-text-muted"><ChevronLeft className="h-4 w-4" />All events</button>

      <div className="mb-3 flex items-start gap-3">
        <DateBox date={event.date} />
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-[16px] font-bold leading-tight text-text-main">{event.title}</h1>
          <p className="mt-0.5 text-[12px] text-text-muted">{[event.venue, event.date].filter(Boolean).join(' · ')}</p>
        </div>
        <SyncStrip />
      </div>

      {/* Totals */}
      <div className="mb-3 grid grid-cols-4 gap-2">
        <StatBox icon={Users} tone="purple" label="People" value={stats.people} />
        <StatBox icon={UserCheck} tone="slate" label="Groups" value={stats.groups} />
        <StatBox icon={Bus} tone="blue" label="By bus" value={stats.bus} />
        <StatBox icon={Home} tone="orange" label="By self" value={stats.self} />
      </div>

      {/* Actions */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {canEdit && <>
          <button onClick={() => fileRef.current?.click()} disabled={busy} className={BTN}><Upload className="h-3.5 w-3.5" />Import Excel</button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={importFile} className="hidden" aria-label="Import registration Excel" />
          <button onClick={() => setAdding(true)} disabled={busy} className={BTN_ON} style={{ background: ACCENT }}><Plus className="h-3.5 w-3.5" />Add person</button>
        </>}
        <button onClick={exportFile} disabled={busy || !stats.people} className={BTN}><Download className="h-3.5 w-3.5" />Export</button>
      </div>

      {/* Filters */}
      <div className="mb-3 space-y-2">
        <div className="flex items-center gap-2 rounded-xl border border-border-light bg-surface px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-text-muted" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, mobile, karyakarta"
            className="w-full bg-transparent text-[13px] text-text-main outline-none placeholder:text-text-muted" />
          {q && <button onClick={() => setQ('')} className="text-text-muted"><X className="h-4 w-4" /></button>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[['all', 'All'], ['bus', 'By bus'], ['self', 'By self']].map(([k, lbl]) => (
            <button key={k} onClick={() => setTravelFilter(k)} className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold ${travelFilter === k ? 'border-transparent text-white' : 'border-border-light text-text-muted'}`} style={travelFilter === k ? { background: k === 'all' ? ACCENT : TRAVEL_ACCENT[k] } : {}}>{lbl}</button>
          ))}
          {karyakartas.length > 0 && (
            <select value={kkFilter} onChange={e => setKkFilter(e.target.value)} className="rounded-full border border-border-light bg-surface px-3 py-1 text-[11.5px] font-semibold text-text-muted outline-none">
              <option value="all">All karyakartas</option>
              {karyakartas.map(k => <option key={k} value={k}>{k}</option>)}
            </select>
          )}
        </div>
      </div>

      <SectionTitle icon={Users} tone="purple" title="Registrations" right={<span className="text-[11px] font-semibold text-text-muted">{shownCount}{shownCount !== stats.people ? ` / ${stats.people}` : ''}</span>} className="mb-2" />

      {shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-light bg-surface py-12 text-center">
          <IconTile icon={Users} tone="purple" size="lg" className="mx-auto mb-3" />
          <p className="text-[13px] font-semibold text-text-muted">{stats.people ? 'No matches' : 'No registrations yet'}</p>
          {canEdit && !stats.people && <p className="mt-1 text-[12px] text-text-muted">Import the Excel list or add people one by one.</p>}
        </div>
      ) : (
        <div className="space-y-2.5">
          {shown.map(g => (
            <div key={g.groupId} className="overflow-hidden rounded-xl border border-border-light bg-surface">
              <div className="flex items-center gap-2 border-l-4 px-3 py-2" style={{ borderColor: ACCENT, background: `${ACCENT}0D` }}>
                <Users className="h-3.5 w-3.5" style={{ color: ACCENT }} />
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-text-main">{g.head?.registeredBy || g.head?.name || 'Group'}</span>
                <span className="text-[11px] font-semibold text-text-muted">{g.members.length}</span>
              </div>
              <div className="divide-y divide-border-light">
                {g.members.map(p => (
                  <div key={p.id} className="flex items-center gap-2.5 px-3 py-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: p.memberType === 'self' ? ACCENT : '#94A3B8' }}>{p.name?.[0] || '?'}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-text-main">{p.name}</span>
                        {p.age && <span className="text-[11px] text-text-muted">· {p.age}y</span>}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-muted">
                        {p.mobile && <span className="inline-flex items-center gap-0.5"><Phone className="h-3 w-3" />{p.mobile}</span>}
                        {p.karyakarta && <span className="inline-flex items-center gap-0.5"><UserCheck className="h-3 w-3" />{p.karyakarta}</span>}
                      </div>
                    </div>
                    <TravelBadge travel={p.travel} />
                    {canEdit && (
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => setEditing(p)} className="grid h-7 w-7 place-items-center rounded-md text-text-muted hover:bg-bg-base hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => removePerson(p)} className="grid h-7 w-7 place-items-center rounded-md text-text-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {adding && <PersonForm eventId={eventId} onSaved={() => { setAdding(false); refresh(); }} onCancel={() => setAdding(false)} />}
      {editing && <PersonForm eventId={eventId} person={editing} onSaved={() => { setEditing(null); refresh(); }} onCancel={() => setEditing(null)} />}
    </div>
  );
}

// ───────────────────────── Event card ───────────────────────────────────────
function EventCard({ event, onOpen }) {
  const stats = regService.eventStats(event.id);
  return (
    <button onClick={() => onOpen(event)} className="flex w-full items-center gap-3 rounded-xl border border-border-light bg-surface p-3 text-left active:scale-[0.99]">
      <DateBox date={event.date} />
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-[13.5px] font-semibold leading-snug text-text-main">{event.title}</h3>
        <p className="mt-0.5 break-words text-[11.5px] text-text-muted">{[event.venue].filter(Boolean).join(' · ')}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
          <span className="rounded-full px-2 py-0.5 text-white" style={{ background: ACCENT }}>{stats.people} people</span>
          <span className="rounded-full bg-bg-base px-2 py-0.5 text-text-muted">{stats.groups} groups</span>
          <span className="rounded-full px-2 py-0.5 text-white" style={{ background: TRAVEL_ACCENT.bus }}>Bus {stats.bus}</span>
          <span className="rounded-full px-2 py-0.5 text-white" style={{ background: TRAVEL_ACCENT.self }}>Self {stats.self}</span>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" />
    </button>
  );
}

// ───────────────────────── Page root ────────────────────────────────────────
export default function RegistrationPage({ user }) {
  const canEdit = isAdminRole(user) || isSevakRole(user) ||
    String(user?.modules || '').toLowerCase().split(/[,|]/).map(s => s.trim()).includes('samaiyo');
  const [, setTick] = useState(0);
  const refresh = () => setTick(t => t + 1);
  const [openId, setOpenId] = useState(null);
  const [newEvent, setNewEvent] = useState(false);

  useEffect(() => {
    try { regService.init(); } catch { /* ignore */ }
    regService.syncDown().then(() => refresh()).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const on = () => refresh();
    window.addEventListener('ac-reg-changed', on); window.addEventListener('ac-reg-synced', on);
    return () => { window.removeEventListener('ac-reg-changed', on); window.removeEventListener('ac-reg-synced', on); };
  }, []);

  const events = useMemo(() => regService.getEvents(), [openId, newEvent]); // eslint-disable-line react-hooks/exhaustive-deps

  if (openId) return <EventDetail eventId={openId} canEdit={canEdit} onBack={() => setOpenId(null)} />;

  return (
    <div className="mx-auto max-w-2xl p-3 sm:p-4">
      <div className="mb-4 flex items-center gap-2">
        <PageTitle emoji="🎉" title="Samaiyo" sub={<>Mahotsav & samaiyo registrations</>} className="flex-1" />
        <SyncStrip />
      </div>

      {canEdit && (
        <button onClick={() => setNewEvent(true)} className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed py-3 text-[12.5px] font-semibold active:scale-[0.99]" style={{ borderColor: `${ACCENT}66`, background: `${ACCENT}0D`, color: ACCENT }}>
          <Plus className="h-4 w-4" /> New registration event
        </button>
      )}

      {events.length === 0 ? (
        <div className="rounded-xl border border-border-light bg-surface py-16 text-center">
          <IconTile icon={PartyPopper} tone="purple" size="lg" className="mx-auto mb-3" />
          <p className="text-[13px] font-semibold text-text-muted">No registration events yet</p>
          {canEdit && <p className="mt-1 text-[12px] text-text-muted">Create one, then import the Excel list.</p>}
        </div>
      ) : (
        <div className="space-y-2.5">
          <SectionTitle icon={CalendarDays} tone="purple" title="Registration events" right={<span className="text-[11px] font-semibold text-text-muted">{events.length}</span>} />
          {events.map(ev => <EventCard key={ev.id} event={ev} onOpen={(e) => setOpenId(e.id)} />)}
        </div>
      )}

      {newEvent && <EventForm onSaved={(ev) => { setNewEvent(false); setOpenId(ev.id); }} onCancel={() => setNewEvent(false)} />}
    </div>
  );
}
