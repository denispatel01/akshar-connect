// ===========================================================================
// Akshar Connect — Samaiyo / Event Registration service (OFFLINE-FIRST)
// ---------------------------------------------------------------------------
// Incoming registrations (RSVPs) for an occasion such as a Mahotsav or Samaiyo.
// The module records MANY events over time — each event is one occasion — and
// within an event a flat list of PEOPLE. People who registered together (a
// family, or one person registering several) share a `groupId`; the group head
// is memberType 'self', the rest 'family'. `travel` is 'bus' or 'self'.
//
// Architecture mirrors busService (proven, offline-first): every write lands
// synchronously in localStorage AND a durable outbox; a background sync engine
// drains the outbox to the Apps Script backend with retries and removes an op
// only after the server acks it. Ids are client-generated and stable, and the
// backend upserts by id, so replaying a lost op never creates a duplicate.
// ===========================================================================

import { dataService, backendApi, backendOnline } from './dataService';

export const MEMBER_TYPES = { self: 'Self', family: 'Family' };
export const TRAVEL_TYPES  = { bus: 'Bus', self: 'Self' };

// ── Storage keys ─────────────────────────────────────────────────────────────
const EVENTS_KEY = 'ac_reg_events_v1';
const PEOPLE_KEY = 'ac_reg_people_v1';
const OUTBOX_KEY = 'ac_reg_outbox_v1';

// ── Small persistence helpers (every read/write is try/caught) ───────────────
function readJSON_(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function writeJSON_(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
}

let MEM = { events: null, people: null };
let flushing = false;
let inited = false;
let lastFlushError = '';

function nowISO_() { return new Date().toISOString(); }
function norm_(s) { return String(s || '').toLowerCase().trim(); }
function emit_(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch { /* ignore */ } }
function uid_(prefix) { return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`; }

// ── Normalizers (coerce sheet strings → typed objects) ───────────────────────
function normalizeEvent_(e) {
  return {
    id: String(e.id || ''),
    title: String(e.title || '').trim(),
    date: String(e.date || '').trim(),
    venue: String(e.venue || '').trim(),
    remarks: String(e.remarks || '').trim(),
    status: (String(e.status || 'active').toLowerCase() === 'void') ? 'void' : 'active',
    createdBy: String(e.createdBy || ''), createdOn: String(e.createdOn || ''),
    updatedBy: String(e.updatedBy || ''), updatedOn: String(e.updatedOn || ''),
  };
}
function normalizePerson_(p) {
  const mt = norm_(p.memberType);
  const tv = norm_(p.travel);
  return {
    id: String(p.id || ''),
    eventId: String(p.eventId || ''),
    groupId: String(p.groupId || ''),
    name: String(p.name || '').trim(),
    age: String(p.age || '').trim(),
    mobile: String(p.mobile || '').replace(/\D/g, ''),
    karyakarta: String(p.karyakarta || '').trim(),
    karyakartaId: String(p.karyakartaId || ''),
    memberType: MEMBER_TYPES[mt] ? mt : 'self',
    travel: TRAVEL_TYPES[tv] ? tv : 'self',
    registeredBy: String(p.registeredBy || '').trim(),
    registeredOn: String(p.registeredOn || '').trim(),
    remarks: String(p.remarks || '').trim(),
    status: (String(p.status || 'active').toLowerCase() === 'void') ? 'void' : 'active',
    createdBy: String(p.createdBy || ''), createdOn: String(p.createdOn || ''),
    updatedBy: String(p.updatedBy || ''), updatedOn: String(p.updatedOn || ''),
  };
}

// ── In-memory cache (hydrated synchronously on first use) ────────────────────
function events_() { if (!MEM.events) MEM.events = (readJSON_(EVENTS_KEY, []) || []).map(normalizeEvent_); return MEM.events; }
function people_() { if (!MEM.people) MEM.people = (readJSON_(PEOPLE_KEY, []) || []).map(normalizePerson_); return MEM.people; }
function saveEventsLocal_() { writeJSON_(EVENTS_KEY, MEM.events); }
function savePeopleLocal_() { writeJSON_(PEOPLE_KEY, MEM.people); }
function outbox_() { return readJSON_(OUTBOX_KEY, []) || []; }
function setOutbox_(arr) { writeJSON_(OUTBOX_KEY, arr); }

// ── Durable outbox (collapse duplicate pending ops for the same id) ──────────
function enqueueUpsert_(action, row) {
  const next = outbox_().filter(op => !(op.action === action && op.payload?.row?.id === row.id));
  next.push({ opId: uid_('op'), action, payload: { row }, tries: 0, queuedAt: nowISO_() });
  setOutbox_(next);
}
function enqueueDelete_(action, upsertAction, id) {
  const box = outbox_().filter(op => {
    const k = op.payload?.row?.id ?? op.payload?.id;
    return !((op.action === action || op.action === upsertAction) && k === id);
  });
  box.push({ opId: uid_('op'), action, payload: { id }, tries: 0, queuedAt: nowISO_() });
  setOutbox_(box);
}

async function flush() {
  if (flushing) return;
  if (!backendOnline() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  if (!outbox_().length) return;
  flushing = true;
  try {
    // Drain in passes, re-reading the outbox each pass. A bulk import enqueues many
    // ops WHILE the first flush is already awaiting the network, so the initial
    // snapshot misses them; looping until a pass makes no progress picks them all up
    // without leaving writes stranded (and without spinning on a persistent error).
    for (;;) {
      const box = outbox_();
      if (!box.length) break;
      const succeeded = new Set();
      const meta = {};
      for (const op of box) {
        try { await backendApi(op.action, op.payload); succeeded.add(op.opId); }
        catch (e) {
          const msg = String((e && e.message) || e);
          lastFlushError = msg;
          if (/not allowed/i.test(msg)) { succeeded.add(op.opId); emit_('ac-reg-error', { message: msg, action: op.action }); }
          else meta[op.opId] = { tries: (op.tries || 0) + 1, lastError: msg };
        }
        emit_('ac-reg-synced', { pending: outbox_().filter(o => !succeeded.has(o.opId)).length });
      }
      const now = outbox_().filter(o => !succeeded.has(o.opId)).map(o => meta[o.opId] ? { ...o, ...meta[o.opId] } : o);
      setOutbox_(now);
      // Nothing cleared this pass → only un-retryable failures remain; stop looping.
      if (!succeeded.size) break;
    }
    if (!outbox_().length) lastFlushError = '';
  } finally {
    flushing = false;
    emit_('ac-reg-synced', { pending: outbox_().length });
  }
}

// ── Pull the latest from the backend, keeping un-synced local work ───────────
async function syncDown() {
  if (!backendOnline() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return { ok: false, offline: true };
  let res;
  try { res = await backendApi('regBootstrap', {}); } catch (e) { return { ok: false, error: e.message }; }
  const serverEvents = (res.events || []).map(normalizeEvent_);
  const serverPeople = (res.people || []).map(normalizePerson_);

  const box = outbox_();
  const pendingEventIds = new Set(box.filter(o => o.action === 'regUpsertEvent' || o.action === 'regDeleteEvent').map(o => o.payload?.row?.id ?? o.payload?.id));
  const pendingPersonIds = new Set(box.filter(o => o.action === 'regUpsertPerson' || o.action === 'regDeletePerson').map(o => o.payload?.row?.id ?? o.payload?.id));

  // Server is authoritative EXCEPT for ids with a pending local op (keep local).
  const mergedEvents = serverEvents.filter(e => !pendingEventIds.has(e.id));
  events_().forEach(e => { if (pendingEventIds.has(e.id)) mergedEvents.push(e); });
  MEM.events = mergedEvents.map(normalizeEvent_); saveEventsLocal_();

  const mergedPeople = serverPeople.filter(p => !pendingPersonIds.has(p.id));
  people_().forEach(p => { if (pendingPersonIds.has(p.id)) mergedPeople.push(p); });
  MEM.people = mergedPeople.map(normalizePerson_); savePeopleLocal_();

  emit_('ac-reg-synced', { pending: outbox_().length, refreshed: true });
  return { ok: true };
}

// ── One-time init ────────────────────────────────────────────────────────────
function init() {
  if (inited) return;
  inited = true;
  events_(); people_();
  try {
    window.addEventListener('online', () => { flush().then(() => syncDown()); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flush(); });
  } catch { /* non-browser */ }
  flush().then(() => syncDown()).catch(() => {});
}

// Active people for an event, in registration order (registeredOn, then createdOn).
function getPeople(eventId, { includeVoid = false } = {}) {
  return people_()
    .filter(p => p.eventId === eventId && (includeVoid || p.status !== 'void'))
    .sort((a, b) =>
      String(a.registeredOn || a.createdOn).localeCompare(String(b.registeredOn || b.createdOn)) ||
      String(a.id).localeCompare(String(b.id)));
}

// ===========================================================================
// Public API
// ===========================================================================
export const regService = {
  init,
  flush,
  syncDown,

  // ---- Reads (instant, offline) ----
  getEvents: ({ includeVoid = false } = {}) => events_()
    .filter(e => includeVoid || e.status !== 'void')
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdOn).localeCompare(String(a.createdOn))),
  getEventById: (id) => events_().find(e => e.id === id) || null,

  getPeople,
  getPersonById: (id) => people_().find(p => p.id === id) || null,

  // People grouped by groupId → [{ groupId, head, members: [person…] }], in order.
  getGroups: (eventId) => {
    const list = getPeople(eventId);
    const order = []; const byGroup = {};
    list.forEach(p => {
      const g = p.groupId || p.id;
      if (!byGroup[g]) { byGroup[g] = { groupId: g, members: [] }; order.push(g); }
      byGroup[g].members.push(p);
    });
    return order.map(g => {
      const grp = byGroup[g];
      grp.head = grp.members.find(m => m.memberType === 'self') || grp.members[0];
      return grp;
    });
  },

  // Totals for an event card / header strip.
  eventStats: (eventId) => {
    const list = getPeople(eventId);
    const groups = new Set();
    let bus = 0, self = 0;
    const byKaryakarta = {};
    list.forEach(p => {
      groups.add(p.groupId || p.id);
      if (p.travel === 'bus') bus++; else self++;
      const k = p.karyakarta || '—';
      byKaryakarta[k] = (byKaryakarta[k] || 0) + 1;
    });
    return { people: list.length, groups: groups.size, bus, self, byKaryakarta };
  },

  pendingCount: () => outbox_().length,
  lastError: () => lastFlushError,
  isOnline: () => backendOnline() && (typeof navigator === 'undefined' || navigator.onLine !== false),

  // ---- Writes (optimistic + durable) ----
  saveEvent: (input) => {
    const actor = dataService.currentActor();
    const now = nowISO_();
    const existingIdx = input.id ? events_().findIndex(e => e.id === input.id) : -1;
    const prev = existingIdx >= 0 ? MEM.events[existingIdx] : null;
    const id = input.id || uid_('REV');
    const event = normalizeEvent_({
      ...(prev || {}), id,
      title: input.title ?? prev?.title ?? '',
      date: input.date ?? prev?.date ?? '',
      venue: input.venue ?? prev?.venue ?? '',
      remarks: input.remarks ?? prev?.remarks ?? '',
      status: input.status ?? prev?.status ?? 'active',
      createdBy: prev?.createdBy || actor, createdOn: prev?.createdOn || now,
      updatedBy: actor, updatedOn: now,
    });
    if (existingIdx >= 0) MEM.events[existingIdx] = event; else MEM.events.unshift(event);
    saveEventsLocal_();
    enqueueUpsert_('regUpsertEvent', event);
    emit_('ac-reg-changed');
    flush();
    try { dataService.logActivity('reg-event', event.title, `${prev ? 'updated' : 'added'} registration event "${event.title}"`); } catch { /* ignore */ }
    return event;
  },
  voidEvent: (id) => { const e = regService.getEventById(id); return e ? regService.saveEvent({ ...e, status: 'void' }) : null; },
  restoreEvent: (id) => { const e = regService.getEventById(id); return e ? regService.saveEvent({ ...e, status: 'active' }) : null; },

  savePerson: (input) => {
    const actor = dataService.currentActor();
    const now = nowISO_();
    const existingIdx = input.id ? people_().findIndex(p => p.id === input.id) : -1;
    const prev = existingIdx >= 0 ? MEM.people[existingIdx] : null;
    const eventId = input.eventId || prev?.eventId || '';
    const id = input.id || uid_('RPN');
    const person = normalizePerson_({
      ...(prev || {}), id, eventId,
      groupId: input.groupId ?? prev?.groupId ?? id,
      name: input.name ?? prev?.name ?? '',
      age: input.age ?? prev?.age ?? '',
      mobile: input.mobile ?? prev?.mobile ?? '',
      karyakarta: input.karyakarta ?? prev?.karyakarta ?? '',
      karyakartaId: input.karyakartaId ?? prev?.karyakartaId ?? '',
      memberType: input.memberType ?? prev?.memberType ?? 'self',
      travel: input.travel ?? prev?.travel ?? 'self',
      registeredBy: input.registeredBy ?? prev?.registeredBy ?? '',
      registeredOn: input.registeredOn ?? prev?.registeredOn ?? now,
      remarks: input.remarks ?? prev?.remarks ?? '',
      status: input.status ?? prev?.status ?? 'active',
      createdBy: prev?.createdBy || actor, createdOn: prev?.createdOn || now,
      updatedBy: actor, updatedOn: now,
    });
    if (existingIdx >= 0) MEM.people[existingIdx] = person; else MEM.people.push(person);
    savePeopleLocal_();
    enqueueUpsert_('regUpsertPerson', person);
    emit_('ac-reg-changed');
    flush();
    return person;
  },

  // Hard-delete one person from a registration (used for row removal).
  deletePerson: (id) => {
    const idx = people_().findIndex(p => p.id === id);
    if (idx < 0) return false;
    MEM.people.splice(idx, 1);
    savePeopleLocal_();
    enqueueDelete_('regDeletePerson', 'regUpsertPerson', id);
    emit_('ac-reg-changed');
    flush();
    return true;
  },

  // Bulk-add many people at once (e.g. an Excel import). `rows` are plain person
  // inputs; people sharing a `groupKey` get one generated groupId. Returns count.
  addPeople: (eventId, rows) => {
    const groupIdFor = {};
    let added = 0;
    rows.forEach((r) => {
      const key = r.groupKey || '';
      let groupId;
      if (key) { groupId = groupIdFor[key] || (groupIdFor[key] = uid_('RGP')); }
      else groupId = uid_('RGP');
      regService.savePerson({ ...r, eventId, groupId });
      added++;
    });
    return added;
  },

  searchKaryakartas: (eventId) => {
    const set = new Set();
    getPeople(eventId).forEach(p => { if (p.karyakarta) set.add(p.karyakarta); });
    return [...set].sort((a, b) => a.localeCompare(b));
  },
};
