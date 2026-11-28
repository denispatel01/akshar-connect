// ===========================================================================
// Akshar Connect — Bal Sabha weekly planning (offline-first)
// ---------------------------------------------------------------------------
// Mirrors the "Sabha & Snacks" sheet: one row per weekly Bal Sabha with the
// leading karyakarta(s), who brings snacks, the food item and a status.
// Works offline (localStorage + a durable outbox) and syncs to the backend.
// Every action and error is written to a rolling text log the user can
// download as a .txt to hand over for troubleshooting.
// ===========================================================================
import { backendApi, backendOnline, dataService } from './dataService';

const PLANS_KEY = 'ac_bal_plans_v1';
const IDEAS_KEY = 'ac_bal_ideas_v1';
const OUTBOX_KEY = 'ac_bal_outbox_v1';
const LOG_KEY = 'ac_bal_log_v1';
const LOG_CAP = 1000;

const MEM = { plans: null, ideas: null, outbox: null, log: null };

const nowISO_ = () => new Date().toISOString();
// LOCAL yyyy-mm-dd (NOT toISOString, which is UTC and shifts the day back in IST).
const localISO_ = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const actor_ = () => { try { return dataService.currentActor ? dataService.currentActor() : ''; } catch { return ''; } };

function read_(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function write_(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* quota / private mode */ } }

const plans_ = () => (MEM.plans || (MEM.plans = read_(PLANS_KEY, [])));
const ideas_ = () => (MEM.ideas || (MEM.ideas = read_(IDEAS_KEY, [])));
const outbox_ = () => (MEM.outbox || (MEM.outbox = read_(OUTBOX_KEY, [])));
const logArr_ = () => (MEM.log || (MEM.log = read_(LOG_KEY, [])));
const savePlans_ = () => write_(PLANS_KEY, plans_());
const saveIdeas_ = () => write_(IDEAS_KEY, ideas_());
const saveOutbox_ = () => write_(OUTBOX_KEY, outbox_());
const saveLog_ = () => write_(LOG_KEY, logArr_());

function emit_(detail) { try { window.dispatchEvent(new CustomEvent('ac-bal-changed', { detail })); } catch { /* non-browser */ } }

// ── Rolling log ──────────────────────────────────────────────────────────────
function log_(action, detail) {
  const arr = logArr_();
  arr.push({ ts: nowISO_(), actor: actor_(), action, detail: detail == null ? '' : (typeof detail === 'string' ? detail : safeJson_(detail)) });
  if (arr.length > LOG_CAP) arr.splice(0, arr.length - LOG_CAP);
  MEM.log = arr; saveLog_();
}
function safeJson_(o) { try { return JSON.stringify(o); } catch { return String(o); } }

function enqueue_(action, key, payload) {
  const box = outbox_().filter(o => !(o.action === action && o.key === key)); // last write wins per key
  box.push({ action, key, payload, ts: nowISO_() });
  MEM.outbox = box; saveOutbox_();
}

async function flush() {
  if (!backendOnline() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return { ok: false, offline: true };
  const box = outbox_();
  if (!box.length) return { ok: true, flushed: 0 };
  let done = 0;
  const remaining = [];
  for (const op of box) {
    try { await backendApi(op.action, op.payload); done++; }
    catch (e) { log_('flush-error', `${op.action} ${op.key}: ${e.message}`); remaining.push(op); }
  }
  MEM.outbox = remaining; saveOutbox_();
  if (done) log_('flush', `synced ${done} change(s), ${remaining.length} still queued`);
  return { ok: true, flushed: done, queued: remaining.length };
}

// ── Sync down ────────────────────────────────────────────────────────────────
async function syncDown() {
  if (!backendOnline() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return { ok: false, offline: true };
  let res;
  try { res = await backendApi('getBalSabha', {}); }
  catch (e) { log_('sync-error', e.message); return { ok: false, error: e.message }; }

  const pendingPlanIds = new Set(outbox_().filter(o => o.action === 'upsertBalSabhaPlan' || o.action === 'deleteBalSabhaPlan').map(o => o.key));
  const pendingIdeaIds = new Set(outbox_().filter(o => o.action === 'upsertBalSnackIdea' || o.action === 'deleteBalSnackIdea').map(o => o.key));

  if (Array.isArray(res.plans)) {
    const server = res.plans.filter(p => !pendingPlanIds.has(String(p.id)));
    const keptLocal = plans_().filter(p => pendingPlanIds.has(String(p.id)));
    MEM.plans = dedupe_([...server, ...keptLocal]); savePlans_();
  }
  if (Array.isArray(res.ideas)) {
    const server = res.ideas.filter(i => !pendingIdeaIds.has(String(i.id)));
    const keptLocal = ideas_().filter(i => pendingIdeaIds.has(String(i.id)));
    MEM.ideas = dedupe_([...server, ...keptLocal]); saveIdeas_();
  }
  log_('sync', `pulled ${(res.plans || []).length} plan(s), ${(res.ideas || []).length} idea(s)`);
  emit_({ synced: true });
  return { ok: true };
}
function dedupe_(list) { const seen = new Set(); const out = []; list.forEach(x => { const id = String(x.id); if (!seen.has(id)) { seen.add(id); out.push(x); } }); return out; }

// ── Public API ───────────────────────────────────────────────────────────────
let inited = false;
function init() {
  if (inited) return; inited = true;
  plans_(); ideas_(); outbox_(); logArr_();
  log_('init', `cache: ${plans_().length} plans, ${ideas_().length} ideas, ${outbox_().length} queued`);
  try {
    window.addEventListener('online', () => { flush().then(() => syncDown()); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flush(); });
  } catch { /* non-browser */ }
  flush().then(() => syncDown()).catch(() => {});
}

const parsePlan_ = (p) => ({
  ...p,
  karyakartas: (() => { try { return Array.isArray(p.karyakartas) ? p.karyakartas : JSON.parse(p.karyakartasJson || '[]'); } catch { return []; } })(),
  status: p.status === 'cancelled' ? 'cancelled' : 'scheduled',
});

const balSabhaService = {
  init, flush, syncDown,
  getLog: () => logArr_().slice(),

  // Plans sorted by date ascending. `futureOnly` drops anything before today.
  getPlans: ({ futureOnly = false } = {}) => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return plans_().map(parsePlan_)
      .filter(p => !futureOnly || (p.date && new Date(p.date) >= today))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  },
  getPlan: (id) => { const p = plans_().find(x => String(x.id) === String(id)); return p ? parsePlan_(p) : null; },

  savePlan: ({ id, date, karyakartas, snacksSeva, foodItem, status, notes }) => {
    const pid = id || `BSP-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const prev = plans_().find(p => String(p.id) === String(pid));
    const row = {
      id: pid, date: String(date || ''),
      karyakartasJson: JSON.stringify(karyakartas || []),
      snacksSeva: String(snacksSeva || ''), foodItem: String(foodItem || ''),
      status: status === 'cancelled' ? 'cancelled' : 'scheduled', notes: String(notes || ''),
      createdBy: prev ? prev.createdBy : actor_(), createdOn: prev ? prev.createdOn : nowISO_(),
      updatedBy: actor_(), updatedOn: nowISO_(),
    };
    MEM.plans = plans_().filter(p => String(p.id) !== String(pid)).concat([row]); savePlans_();
    enqueue_('upsertBalSabhaPlan', pid, { row, actor: actor_() });
    log_(prev ? 'edit-plan' : 'add-plan', { id: pid, date: row.date, karyakartas: karyakartas || [], snacksSeva: row.snacksSeva, foodItem: row.foodItem, status: row.status, notes: row.notes });
    emit_({ plan: pid }); flush();
    return parsePlan_(row);
  },

  deletePlan: (id) => {
    const prev = plans_().find(p => String(p.id) === String(id));
    MEM.plans = plans_().filter(p => String(p.id) !== String(id)); savePlans_();
    enqueue_('deleteBalSabhaPlan', String(id), { id, actor: actor_() });
    log_('delete-plan', prev ? { id, date: prev.date } : { id });
    emit_({ plan: id }); flush();
  },

  // Snack ideas pool.
  getIdeas: () => ideas_().slice().sort((a, b) => String(a.label).localeCompare(String(b.label))),
  saveIdea: (label) => {
    const text = String(label || '').trim(); if (!text) return null;
    if (ideas_().some(i => String(i.label).toLowerCase() === text.toLowerCase())) return null; // no dupes
    const row = { id: `IDEA-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`, label: text, createdBy: actor_(), createdOn: nowISO_() };
    MEM.ideas = ideas_().concat([row]); saveIdeas_();
    enqueue_('upsertBalSnackIdea', row.id, { row, actor: actor_() });
    log_('add-idea', text); emit_({ idea: row.id }); flush();
    return row;
  },
  deleteIdea: (id) => {
    const prev = ideas_().find(i => String(i.id) === String(id));
    MEM.ideas = ideas_().filter(i => String(i.id) !== String(id)); saveIdeas_();
    enqueue_('deleteBalSnackIdea', String(id), { id, actor: actor_() });
    log_('delete-idea', prev ? prev.label : id); emit_({ idea: id }); flush();
  },

  // Generate upcoming weekly dates (default Sunday) that don't already exist, as
  // blank scheduled plans — future only, never past.
  seedUpcoming: ({ weeks = 12, weekday = 0 } = {}) => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const have = new Set(plans_().map(p => String(p.date)));
    // First upcoming `weekday` on/after today.
    const d = new Date(today);
    const delta = (weekday - d.getDay() + 7) % 7;
    d.setDate(d.getDate() + delta);
    let added = 0;
    for (let i = 0; i < weeks; i++) {
      const iso = localISO_(d);
      if (!have.has(iso)) { balSabhaService.savePlan({ date: iso, karyakartas: [], snacksSeva: '', foodItem: '', status: 'scheduled', notes: '' }); added++; }
      d.setDate(d.getDate() + 7);
    }
    log_('seed-upcoming', `added ${added} upcoming week(s)`);
    return added;
  },

  // Repeat the whole current schedule: clone every plan (in date order) onto the
  // consecutive weeks AFTER the last planned date. One press = one more cycle.
  repeatSchedule: () => {
    const cycle = balSabhaService.getPlans().slice(); // all, date order
    if (!cycle.length) return 0;
    const last = new Date(cycle[cycle.length - 1].date);
    if (isNaN(last.getTime())) return 0;
    const d = new Date(last);
    let added = 0;
    cycle.forEach((p) => {
      d.setDate(d.getDate() + 7);
      balSabhaService.savePlan({
        date: localISO_(d), karyakartas: [...(p.karyakartas || [])],
        snacksSeva: p.snacksSeva || '', foodItem: p.foodItem || '', status: p.status, notes: p.notes || '',
      });
      added++;
    });
    log_('repeat-schedule', `cloned ${added} week(s) after ${cycle[cycle.length - 1].date}`);
    return added;
  },

  // Build the plain-text troubleshooting log and trigger a .txt download.
  downloadLog: () => {
    const lines = [];
    lines.push('Akshar Connect — Bal Sabha planning log');
    lines.push(`Generated: ${new Date().toLocaleString('en-IN')}`);
    lines.push(`User: ${actor_() || '(unknown)'}`);
    lines.push(`Online: ${backendOnline() && (typeof navigator === 'undefined' || navigator.onLine !== false) ? 'yes' : 'no'}  ·  Queued (unsynced): ${outbox_().length}`);
    lines.push('-'.repeat(60));
    logArr_().forEach(e => lines.push(`${e.ts}  [${e.action}]  ${e.actor ? '(' + e.actor + ') ' : ''}${e.detail}`));
    if (outbox_().length) {
      lines.push('-'.repeat(60));
      lines.push('UNSYNCED QUEUE:');
      outbox_().forEach(o => lines.push(`  ${o.ts}  ${o.action}  ${o.key}`));
    }
    const text = lines.join('\n');
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `bal-sabha-log-${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { log_('download-log-error', e.message); }
    return text;
  },

  isOnline: () => backendOnline() && (typeof navigator === 'undefined' || navigator.onLine !== false),
  pendingCount: () => outbox_().length,
  log: log_,
};

export { balSabhaService };
