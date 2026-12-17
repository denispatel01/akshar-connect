import { INITIAL_DEVOTEES, INITIAL_SABHAS, INITIAL_THOUGHTS, INITIAL_USERS } from './mockData';
import { normalizeDevotee, toBackendRow, withTag, parseTags } from './devoteeSchema';

// Count non-empty fields — used to keep the "more complete" record when an id
// appears twice in the sheet.
function completeness_(d) { let n = 0; for (const k in d) { const v = d[k]; if (v !== '' && v != null && !(Array.isArray(v) && v.length === 0)) n++; } return n; }
// Collapse duplicate-id devotees to one (the most complete); id-less rows kept.
function dedupeDevoteesById_(list) {
  if (!Array.isArray(list)) return list;
  const byId = new Map(); const noId = [];
  for (const d of list) {
    const id = String(d?.id || '').trim();
    if (!id) { noId.push(d); continue; }
    const prev = byId.get(id);
    if (!prev || completeness_(d) > completeness_(prev)) byId.set(id, d);
  }
  return [...byId.values(), ...noId];
}
let _ddCache = { src: null, out: [] };

// ===== Live backend =====================================================
// Replaced at build time with the deployed Apps Script /exec URL.
const API_URL = "https://script.google.com/macros/s/AKfycbw-LyYduU1mUaXwamTGPyh_TtP6pZkO3pTCPPGKMQOhUwJhFa_Z4wFzz83FYXnq9YqAnA/exec";
const hasBackend = () => typeof API_URL === 'string' && API_URL.indexOf('http') === 0;

const SESSION_KEY = 'ac_session_v1';
// Per-devotee seva history cache (id -> { done, received, ts }) so a profile's Seva
// section opens instantly and re-opens hit no network. Cleared on any seva write.
const _sevaByDevotee = new Map();
// Small in-memory trail of recent user actions, attached to any error report so
// an opaque "Script error." still says what the user was doing when it hit.
let breadcrumbs_ = [];
const CACHE_KEY = 'ac_cache_v1';
const MAIL_KEY = 'ac_mail_v1';
const PENDING_PHOTO_KEY = 'ac_pending_photos_v1';

// The admin's email-notification preference, cached locally so every write can be
// stamped with the state that was true AT THE MOMENT of the change (#104). Default
// ON to match the server default. Writing `false` means "mail is off right now".
function mailCached_() {
  try { return localStorage.getItem(MAIL_KEY) !== 'false'; } catch { return true; }
}

const ADMIN_SEED = { mobile:'9924598434', pin:'170853', password:'', role:'Admin', name:'Denis Patel' };

// A role typed into the Users sheet can drift in case/whitespace ("admin",
// " Admin ", "SEVAK"). The whole client gates on exact strings (role === 'Admin'),
// so a drifted role silently demotes a real Admin to read-only — e.g. they can't
// edit Ghari orders even though the backend (case-insensitive) would accept it.
// Canonicalize the role ONCE here, when the session is built, so every gate in
// the app sees the exact expected casing.
function canonRole_(role) {
  const r = String(role || '').trim().toLowerCase();
  if (r === 'admin') return 'Admin';
  if (r === 'sevak') return 'Sevak';
  if (r === 'devotee') return 'Devotee';
  return role || 'Devotee';
}
function saveSession_(user) {
  const u = user ? { ...user, role: canonRole_(user.role) } : user;
  localStorage.setItem(SESSION_KEY, JSON.stringify(u));
  return u;
}

// The signed-in actor as a stable "Name (mobile)" label for audit columns
// (createdBy / updatedBy). Reads the real session key — earlier code read a
// non-existent 'ac-session' key, so these columns were never populated.
function actorLabel() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (!s) return 'System';
    const name = (s.name || '').trim();
    const mobile = (s.mobile || '').toString().trim();
    if (name && mobile) return `${name} (${mobile})`;
    return name || mobile || 'System';
  } catch { return 'System'; }
}
function actorMobile_() {
  try { return (JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')?.mobile || '').toString(); }
  catch { return ''; }
}
function actorName_() {
  try { return (JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')?.name || 'Someone'); }
  catch { return 'Someone'; }
}
// Next sequential family id: "FAM" + (highest existing FAM number + 1), zero-padded
// to 3 digits (FAM001, …, FAM201, FAM202). Scans only FAM-style ids so legacy /
// non-FAM values never affect the counter.
function nextFamilyId_() {
  const max = (DB.devotees || []).reduce((m, d) => {
    const mt = /^FAM(\d+)$/i.exec(String(d.familyId || '').trim());
    if (!mt) return m;
    const n = parseInt(mt[1], 10);
    return (!isNaN(n) && n > m) ? n : m;
  }, 0);
  return 'FAM' + String(max + 1).padStart(3, '0');
}
// Short device label from the user agent, e.g. "Android · Chrome" / "Windows · Chrome".
function deviceLabel_() {
  try {
    const ua = navigator.userAgent || '';
    let os = 'Device';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'Mac';
    else if (/Linux/i.test(ua)) os = 'Linux';
    let br = 'Browser';
    if (/Edg\//i.test(ua)) br = 'Edge';
    else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) br = 'Chrome';
    else if (/Firefox\//i.test(ua)) br = 'Firefox';
    else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) br = 'Safari';
    const form = /Mobi|Android|iPhone/i.test(ua) ? 'Mobile' : 'Desktop';
    return `${form} · ${os} · ${br}`;
  } catch { return 'Device'; }
}
// Fire-and-forget activity logger — never blocks the UI (same pattern as push()).
function logActivity_(action, target, detail) {
  try {
    const row = {
      ts: new Date().toISOString(), actor: actorLabel(), actorMobile: actorMobile_(),
      action: action || '', target: target || '', detail: detail || '', device: deviceLabel_(),
    };
    push('logActivity', { row });
  } catch (e) { /* never break the app for logging */ }
}
// Human list of changed field labels between two devotee records (for the log).
const ACTIVITY_FIELD_LABELS = {
  firstName: 'First Name', middleName: 'Middle Name', lastName: 'Last Name', gender: 'Gender',
  dob: 'DOB', bloodGroup: 'Blood Group', maritalStatus: 'Marital Status', anniversary: 'Anniversary',
  mobile: 'Mobile', whatsapp: 'WhatsApp', email: 'Email', area: 'Area', city: 'City', address: 'Address',
  qualification: 'Qualification', grade: 'Grade', education: 'Education', educationStatus: 'Education Status',
  school: 'School', profession: 'Profession', professionField: 'Field', companyName: 'Company',
  yuvakType: 'Yuvak Type', familyId: 'Family', relation: 'Relation', type: 'Family Role',
  followupKaryakarta: 'Karyakarta', reference: 'Reference', tags: 'Tags', notes: 'Notes', status: 'Status',
  dateOfJoining: 'Date of Joining', photo: 'Photo',
};
function changedFieldLabels_(prev, next) {
  const labels = [];
  for (const k in ACTIVITY_FIELD_LABELS) {
    const a = k === 'tags' ? (prev[k] || []).join('|') : (prev[k] ?? '');
    const b = k === 'tags' ? (next[k] || []).join('|') : (next[k] ?? '');
    if (String(a) !== String(b)) labels.push(ACTIVITY_FIELD_LABELS[k]);
  }
  return labels;
}
// The backend-row keys that changed between two devotee records — sent to the
// server so the edit email can highlight exactly what was updated (#108).
function changedFieldKeys_(prev, next) {
  const keys = [];
  for (const k in ACTIVITY_FIELD_LABELS) {
    const a = k === 'tags' ? (prev[k] || []).join('|') : (prev[k] ?? '');
    const b = k === 'tags' ? (next[k] || []).join('|') : (next[k] ?? '');
    if (String(a) !== String(b)) keys.push(k);
  }
  // Name is shown in the email header; surface it when any name part changed.
  if (['firstName', 'middleName', 'lastName'].some(k => keys.includes(k))) keys.push('name');
  return keys;
}
function humanList_(arr) {
  if (!arr.length) return '';
  if (arr.length === 1) return arr[0];
  if (arr.length === 2) return `${arr[0]} and ${arr[1]}`;
  return `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`;
}

// In-memory database (populated by bootstrap before the app renders).
let DB = { users: [], devotees: [], sabhas: [], thoughts: [], attendance: [], followups: [], areas: [], announcements: [] };

const delay = (ms) => new Promise(r => setTimeout(r, ms));

// App-wide "something is loading" signal. Every backend call flows through api(),
// so counting in-flight requests here gives a single, accurate loading state for
// the whole app — surfaced as the thin, non-blocking top progress bar. Components
// never have to wire this up themselves.
let inFlight_ = 0;
function emitLoading_() { try { window.dispatchEvent(new CustomEvent('ac-loading', { detail: { count: inFlight_, loading: inFlight_ > 0 } })); } catch { /* non-browser */ } }
export function isBackendBusy() { return inFlight_ > 0; }

async function api(action, payload = {}) {
  // Attach the signed-in actor's mobile so the backend can authorize writes
  // (e.g. Ghari Seva is view-only for Sevaks). Harmless for other endpoints;
  // an explicit payload.actorMobile still wins.
  const body = JSON.stringify({ action, actorMobile: actorMobile_(), ...payload });
  inFlight_++; emitLoading_();
  let lastErr;
  try {
    for (let n = 1; n <= 4; n++) {
      try {
        const r = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // simple request, no CORS preflight
          body, redirect: 'follow'
        });
        const t = await r.text();
        let d; try { d = JSON.parse(t); } catch (e) { lastErr = new Error('Server busy'); await delay(500 * n); continue; }
        if (d && d.ok === false) throw new Error(d.error || 'Error');
        return d;
      } catch (e) { lastErr = e; await delay(500 * n); }
    }
    throw lastErr || new Error('Network error');
  } finally { inFlight_ = Math.max(0, inFlight_ - 1); emitLoading_(); }
}

// Reusable backend access for sibling services (e.g. the Ghari module), so they
// share the SAME deployed /exec URL and the retrying `api()` without re-declaring
// it. `backendApi` throws on failure (the caller's queue decides whether to retry);
// `backendOnline` reports whether a live backend is configured at all.
export function backendApi(action, payload = {}) { return api(action, payload); }
export function backendOnline() { return hasBackend(); }

// Fire-and-forget write with retry; keeps UI snappy (optimistic).
function push(action, payload) {
  if (!hasBackend()) return;
  // Stamp the mail-on/off intent as it is RIGHT NOW onto every notifying write, so
  // a later toggle can't resurrect suppressed emails (#104). The server honours
  // this per-request flag over its global setting.
  let body = payload;
  if (action === 'insert' || action === 'update' || action === 'remove') {
    body = { ...payload, mail: mailCached_() };
  }
  api(action, body).catch(err => console.warn('sync failed:', action, err.message));
}

function saveCache() { try { localStorage.setItem(CACHE_KEY, JSON.stringify(DB)); } catch (e) {} }

// In-memory overlay of Swadhyay rows saved this session (key = devoteeId|date), so
// a just-saved value is never hidden by a briefly-stale backend read.
const swadhyayLocal_ = {};
function overlaySwadhyay_(devoteeId, rows) {
  const out = (rows || []).slice();
  const byKey = {};
  out.forEach((r, i) => { byKey[String(r.devoteeId) + '|' + r.date] = i; });
  Object.keys(swadhyayLocal_).forEach((k) => {
    const row = swadhyayLocal_[k];
    if (String(row.devoteeId) !== String(devoteeId)) return;
    if (byKey[k] !== undefined) out[byKey[k]] = { ...out[byKey[k]], ...row };
    else out.push(row);
  });
  return out;
}

// ── Background profile-photo upload (#107 optimistic) ─────────────────────────
// A devotee is saved INSTANTLY with the photo held locally as a data URI (so the
// UI feels snappy and the base64 never bloats the sheet). The heavy Drive upload
// runs here in the background; once it succeeds we write ONLY the Drive URL to the
// record and the sheet. Pending uploads are queued in localStorage so a failed /
// offline upload is retried on the next flush (bootstrap + when back online).
function pendingPhotos_() { try { return JSON.parse(localStorage.getItem(PENDING_PHOTO_KEY) || '[]'); } catch { return []; } }
function savePendingPhotos_(list) { try { localStorage.setItem(PENDING_PHOTO_KEY, JSON.stringify(list)); } catch (e) {} }
function queuePhotoUpload_(id, dataUri, mobile) {
  if (!id || String(dataUri || '').indexOf('data:') !== 0) return;
  const list = pendingPhotos_().filter(p => p.id !== id); // one pending photo per devotee (latest wins)
  list.push({ id, dataUri, mobile: mobile || '' });
  savePendingPhotos_(list);
  flushPhotoUploads_();
}
let flushingPhotos = false;
async function flushPhotoUploads_() {
  if (flushingPhotos || !hasBackend()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const list = pendingPhotos_();
  if (!list.length) return;
  flushingPhotos = true;
  try {
    for (const item of list) {
      let url = null;
      try { const r = await api('uploadPhoto', { dataUri: item.dataUri, id: item.mobile || item.id }); url = (r && r.url) ? r.url : null; } catch { url = null; }
      if (!url || url.indexOf('data:') === 0) continue; // upload failed — keep it queued for the next flush
      const idx = DB.devotees.findIndex(d => d.id === item.id);
      if (idx !== -1) {
        DB.devotees[idx] = normalizeDevotee({ ...DB.devotees[idx], photo: url });
        saveCache();
        push('update', { collection: 'Devotees', keyField: 'id', key: item.id, row: toBackendRow(DB.devotees[idx]), changed: ['photo'] });
        try { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('ac-devotee-photo-synced', { detail: { id: item.id, url } })); } catch (e) {}
      }
      savePendingPhotos_(pendingPhotos_().filter(p => p.id !== item.id)); // done — drop it
    }
  } finally { flushingPhotos = false; }
}
if (typeof window !== 'undefined') window.addEventListener('online', () => { try { flushPhotoUploads_(); } catch (e) {} });

// Synchronously populate DB from the local cache (or the bundled dataset) so the
// app can render INSTANTLY without waiting for the network. Returns the source.
function hydrateSync() {
  try {
    const c = localStorage.getItem(CACHE_KEY);
    if (c) {
      const parsed = JSON.parse(c);
      DB = {
        users: parsed.users || [], devotees: (parsed.devotees || []).map(normalizeDevotee),
        sabhas: parsed.sabhas || [], thoughts: parsed.thoughts || [],
        attendance: parsed.attendance || [], followups: parsed.followups || [],
        areas: parsed.areas || [], announcements: parsed.announcements || [],
      };
      ensureSeedAdminPin_();
      return 'cache';
    }
  } catch (e) { /* fall through to bundled */ }
  loadDemo();
  ensureSeedAdminPin_();
  return 'bundled';
}

function loadDemo() {
  DB = {
    users: [...INITIAL_USERS], devotees: INITIAL_DEVOTEES.map(normalizeDevotee),
    sabhas: [...INITIAL_SABHAS], thoughts: [...INITIAL_THOUGHTS], attendance: [], followups: [], areas: []
  };
}

/** Keep seed admin PIN in sync (e.g. after changing ADMIN_SEED or old 5-digit cache). */
function ensureSeedAdminPin_() {
  const idx = DB.users.findIndex(u => String(u.mobile) === ADMIN_SEED.mobile);
  if (idx < 0) return;
  if (String(DB.users[idx].pin) === String(ADMIN_SEED.pin)) return;
  DB.users[idx] = { ...DB.users[idx], pin: ADMIN_SEED.pin };
  saveCache();
  push('upsertUser', DB.users[idx]);
}

// Called once from main.jsx BEFORE the app renders.
// People (first + last) who — together with their whole family — are "Old".
// Everyone else is "New". Used once by the bootstrap classification.
const OLD_PEOPLE = [
  ['Hemant', 'Ahir'], ['Hasmukh', 'Chandegara'], ['Suketu', 'Thakor'], ['Vrajesh', 'Panchal'],
  ['Pratik', 'Patel'], ['Ashwin', 'Patel'], ['Aman', 'Jadav'], ['Prerak', 'Ariwala'],
  ['Nirdosh', 'Patel'], ['Ashish', 'Makwana'], ['Rigal', 'Patel'], ['Girish', 'Bodiwala'],
  ['Jenish', 'Bodiwala'], ['Nanu', 'Ahir'], ['Bhadresh', 'Gandhi'], ['Mehul', 'Gandhi'],
  ['Akshit', 'Panchal'], ['Yogesh', 'Panchal'], ['Yogesh', 'Bhagat'], ['Kanti', 'Sakanwala'],
  ['Nilesh', 'Chapaneriya'], ['Digesh', 'Patel'], ['Priyank', 'Mistry'], ['Milan', 'Bhatt'],
  ['Ravi', 'Papoliwala'],
];

// Normalize a name part: lowercase, drop honorific suffixes, keep letters only.
const normName_ = (s) => String(s || '').toLowerCase().replace(/bhai|kumar/g, '').replace(/[^a-z]/g, '');

function firstLast_(dv) {
  const parts = String(dv.name || '').trim().split(/\s+/).filter(Boolean);
  const first = dv.firstName || parts[0] || '';
  const last = dv.lastName || (parts.length > 1 ? parts[parts.length - 1] : '');
  return [normName_(first), normName_(last)];
}

// First names match if equal or one is a prefix of the other (handles
// "Priyank" vs "Priyankkumar", "Digesh" vs "Digesh (Denis)").
const firstMatch_ = (a, b) => a && b && (a === b || a.startsWith(b) || b.startsWith(a));

// Returns the Set of familyIds that should be marked Old.
function classifyOldFamilies_(devotees) {
  const old = OLD_PEOPLE.map(([f, l]) => [normName_(f), normName_(l)]);
  const families = new Set();
  devotees.forEach((dv) => {
    const [f, l] = firstLast_(dv);
    if (old.some(([of, ol]) => l === ol && firstMatch_(f, of))) families.add(dv.familyId || dv.id);
  });
  return families;
}

async function bootstrap() {
  if (!hasBackend()) { loadDemo(); return { mode: 'demo' }; }
  try {
    const d = await api('bootstrap');
    DB.users = d.users || []; DB.devotees = (d.devotees || []).map(normalizeDevotee);
    DB.sabhas = d.sabhas || []; DB.thoughts = d.thoughts || [];
    DB.attendance = d.attendance || []; DB.followups = d.followups || [];
    DB.areas = d.areas || []; DB.announcements = d.announcements || [];
    // Self-healing: if any stored devotee still carries a tag that is no longer
    // in the catalog (e.g. a removed tag) or a duplicate, rewrite the cleaned
    // rows once. normalizeDevotee already stripped them in-memory, so this just
    // persists the purge. Self-terminating: once the sheet is clean it stops.
    const rawDevotees = d.devotees || [];
    const needsTagPurge = rawDevotees.some(r => {
      const rawKeys = String(r.tags || '').split(/[|,]/).map(s => s.trim()).filter(Boolean);
      const cleaned = parseTags(r.tags);
      return rawKeys.length !== cleaned.length || rawKeys.some(k => !cleaned.includes(k));
    });
    if (needsTagPurge && DB.devotees.length) {
      try { await api('replaceDevotees', { rows: DB.devotees.map(toBackendRow) }); } catch (e) { /* non-fatal */ }
    }
    // One-time Old/New classification. Runs only while some devotee still has a
    // blank oldNew (i.e. before this has ever been applied). The listed people
    // and everyone in their family are marked Old; everyone else New. Once every
    // record has a value it never runs again, and new devotees default to New.
    const needsOldNew = DB.devotees.length && (d.devotees || []).some(r => !String(r.oldNew || '').trim());
    if (needsOldNew) {
      const oldFamilyIds = classifyOldFamilies_(DB.devotees);
      DB.devotees = DB.devotees.map(dv => normalizeDevotee({
        ...dv,
        oldNew: oldFamilyIds.has(dv.familyId || dv.id) ? 'Old' : 'New',
      }));
      try { await api('replaceDevotees', { rows: DB.devotees.map(toBackendRow) }); } catch (e) { /* non-fatal */ }
    }
    // First run: populate the new sheet with the bundled devotee list.
    if (DB.devotees.length === 0 && INITIAL_DEVOTEES.length) {
      await api('seedDevotees', { rows: INITIAL_DEVOTEES.map(r => toBackendRow(normalizeDevotee(r))) });
      DB.devotees = INITIAL_DEVOTEES.map(normalizeDevotee);
    }
    // Ensure the seed admin account exists on the live sheet.
    if (!DB.users.some(u => String(u.mobile) === ADMIN_SEED.mobile)) {
      try { await api('upsertUser', ADMIN_SEED); } catch (e) { /* non-fatal */ }
      DB.users.push({ ...ADMIN_SEED });
    }
    ensureSeedAdminPin_();
    saveCache();
    try { flushPhotoUploads_(); } catch (e) { /* non-fatal */ }
    return { mode: 'live' };
  } catch (e) {
    // Offline: use last cached data, else demo seed.
    const c = localStorage.getItem(CACHE_KEY);
    if (c) { try { DB = JSON.parse(c); DB.devotees = (DB.devotees || []).map(normalizeDevotee); DB.followups = DB.followups || []; return { mode: 'cache' }; } catch (er) {} }
    loadDemo();
    return { mode: 'demo', error: e.message };
  }
}

// ---- Auth matchers (cache-based, format-tolerant) --------------------------
// Compare mobiles by their last 10 digits so stored country codes / spaces / a
// numeric-vs-string mismatch never block a valid login.
function normMobile_(m) { return String(m || '').replace(/\D/g, '').slice(-10); }
function matchUser_(mobile, pin) {
  const nm = normMobile_(mobile), p = String(pin);
  return DB.users.find(u => normMobile_(u.mobile) === nm && String(u.pin) === p) || null;
}
// Parse a stored DOB into zero-padded {d, mo, y} whether it's YYYY-MM-DD or
// DD-MM-YYYY (or a 2-digit year), so DOB-PIN logins survive format drift.
function parseDobParts_(dob) {
  const s = String(dob || '').trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) return { y: m[1], mo: m[2].padStart(2, '0'), d: m[3].padStart(2, '0') };
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s);
  if (m) { let y = m[3]; if (y.length === 2) y = (+y > 30 ? '19' : '20') + y; return { y, mo: m[2].padStart(2, '0'), d: m[1].padStart(2, '0') }; }
  return null;
}
function matchDevoteeDob_(mobile, pin) {
  const nm = normMobile_(mobile);
  const entered = String(pin).replace(/\D/g, '');
  // A mobile can be SHARED by several devotees (e.g. a son's record carries his
  // father's number because he has no phone of his own). Check EVERY record on
  // that number and log in whoever's DOB matches — so father and son each sign
  // in with their own DOB on the same mobile.
  const candidates = DB.devotees.filter(d => normMobile_(d.mobile) === nm && d.dob);
  for (const dev of candidates) {
    const p = parseDobParts_(dev.dob);
    if (!p) continue;
    if (entered === `${p.d}${p.mo}${p.y}` || entered === `${p.d}${p.mo}${p.y.slice(2)}`) return dev;
  }
  return null;
}
// Is this mobile already present in the cached data (as a staff user or a
// devotee)? If so, a failed login is a wrong PIN — no need to hit the network.
function mobileKnown_(mobile) {
  const nm = normMobile_(mobile);
  return DB.users.some(u => normMobile_(u.mobile) === nm) || DB.devotees.some(d => normMobile_(d.mobile) === nm);
}
// Build a devotee session object from a matched devotee record.
function devSession_(devotee) {
  if (!devotee) return null;
  return {
    mobile: String(devotee.mobile || ''), name: devotee.name || 'Devotee', role: 'Devotee',
    pin: '', password: '', devoteeId: devotee.id, familyId: devotee.familyId || devotee.id,
  };
}

export const dataService = {
  bootstrap,
  hydrateSync,
  isLive: () => hasBackend(),

  // ---- Auth ----
  // Unified login: cache-first (instant, no network) for BOTH a staff PIN and a
  // devotee DOB-PIN. Only if nothing matches in cache do we refresh once from the
  // backend and retry — so an existing devotee logs in instantly, and a newly
  // added / stale-cache devotee still works after one refresh. Fixes slow logins
  // and "can't log in" for recently added devotees.
  login: async (mobile, pin) => {
    const tryCache = () => matchUser_(mobile, pin) || devSession_(matchDevoteeDob_(mobile, pin));
    let user = tryCache();
    // Only hit the network when the mobile is UNKNOWN in cache (a possibly new /
    // stale-cache account). A known mobile with a bad PIN is simply wrong — fail
    // instantly, no slow network round-trip.
    if (!user && !mobileKnown_(mobile) && hasBackend()) {
      try { const r = await api('getUsers', {}); if (r && Array.isArray(r.users)) DB.users = r.users; } catch (e) { /* offline */ }
      user = tryCache();
      if (!user) { try { await bootstrap(); } catch (e) { /* offline */ } user = tryCache(); }
      saveCache();
    }
    if (!user) throw new Error('Invalid Mobile Number or PIN. Please check your credentials.');
    user = saveSession_(user);
    logActivity_('login', '', `logged in (${deviceLabel_()})`);
    return { success: true, user };
  },

  // Kept for backward compatibility — both now delegate to the unified matchers.
  loginWithPin: async (mobile, pin) => {
    let user = matchUser_(mobile, pin);
    if (!user && hasBackend()) {
      try { const r = await api('getUsers', {}); if (r && Array.isArray(r.users)) { DB.users = r.users; saveCache(); } } catch (e) { /* offline */ }
      user = matchUser_(mobile, pin);
    }
    if (user) { user = saveSession_(user); logActivity_('login', '', `logged in (${deviceLabel_()})`); return { success: true, user }; }
    throw new Error('Invalid Mobile Number or PIN. Please check your credentials.');
  },

  // Devotee self-login: mobile + DOB. Password is the date of birth in
  // dd-MM-yyyy (e.g. 01121995). A 2-digit year (ddMMyy) is still accepted.
  loginWithDob: async (mobile, dob) => {
    let devotee = DB.devotees.find(d => normMobile_(d.mobile) === normMobile_(mobile));
    // Stale cache / newly added devotee: refresh once from the backend and retry.
    if (!devotee && hasBackend()) {
      try { await bootstrap(); saveCache(); } catch (e) { /* offline */ }
      devotee = DB.devotees.find(d => normMobile_(d.mobile) === normMobile_(mobile));
    }
    if (!devotee) throw new Error('No devotee found with this mobile number.');
    // Match ANY record on this mobile whose DOB matches (handles a shared number),
    // and sign in as THAT person — not just the first record found.
    const matched = matchDevoteeDob_(mobile, dob);
    if (!matched) {
      const anyDob = DB.devotees.some(d => normMobile_(d.mobile) === normMobile_(mobile) && d.dob);
      if (!anyDob) throw new Error('Date of birth not set for this record. Contact your Mandal admin.');
      throw new Error('Incorrect date of birth. Use format DD-MM-YYYY (e.g. 01-12-1995).');
    }
    const sessionUser = saveSession_(devSession_(matched));
    logActivity_('login', '', `logged in (${deviceLabel_()})`);
    return { success: true, user: sessionUser };
  },

  getActivity: async ({ mine = false, limit = 300 } = {}) => {
    if (!hasBackend()) return [];
    const res = await api('activity', { actor: mine ? actorLabel() : '', limit });
    return (res && res.activity) || [];
  },
  logActivity: (action, target, detail) => logActivity_(action, target, detail),

  // Admin: pull the exception/error log (newest first) for the date-wise .txt export.
  getErrorLog: async ({ status = 'all', limit = 1000 } = {}) => {
    if (!hasBackend()) return { ok: false, errors: [] };
    try { const r = await api('getErrorLog', { status, limit }); return r || { ok: false, errors: [] }; }
    catch (e) { return { ok: false, error: e.message, errors: [] }; }
  },

  // Admin: one fast read of recent activity rows — the App Usage page aggregates
  // counts and drills down from this in memory (no per-click backend calls).
  getUsageDump: async ({ limit = 6000 } = {}) => {
    if (!hasBackend()) return { ok: false, rows: [], total: 0 };
    try { const r = await api('getUsageDump', { limit }); return r || { ok: false, rows: [] }; }
    catch (e) { return { ok: false, error: e.message, rows: [] }; }
  },
  // Admin: app-usage analytics aggregated from the Activity log.
  getUsageStats: async () => {
    if (!hasBackend()) return { ok: false, total: 0, members: 0, byAction: {}, users: [] };
    try { const r = await api('getUsageStats', {}); return r || { byAction: {}, users: [] }; }
    catch (e) { return { ok: false, error: e.message, byAction: {}, users: [] }; }
  },
  // Admin: raw activity rows for a drill-down (by action(s) and/or member mobile).
  getUsageDetail: async ({ actions = '', actorMobile = '', limit = 500 } = {}) => {
    if (!hasBackend()) return [];
    try { const r = await api('getUsageDetail', { actions, actorMobile, limit }); return (r && r.rows) || []; }
    catch { return []; }
  },

  // Admin: make an on-demand Drive backup of the whole sheet now.
  backupNow: async () => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('backupNow', {});
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Backup failed.');
    return r.result;
  },

  // Admin "watch all activity": push every logged action to the watcher's device(s).
  getActivityWatch: async () => {
    if (!hasBackend()) return { on: false, mobile: '' };
    try { const r = await api('getActivityWatch', {}); return { on: !!(r && r.on), mobile: (r && r.mobile) || '' }; } catch { return { on: false, mobile: '' }; }
  },
  setActivityWatch: async ({ on, mobile = '' }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('setActivityWatch', { on: !!on, mobile });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to update.');
    return { on: !!r.on, mobile: r.mobile || '' };
  },

  // Admin: turn notification email on/off (server-side flag).
  // Synchronous cached value — lets the UI show the toggle instantly instead of a
  // "Loading…" state while the (sometimes slow) server call is in flight.
  mailEnabledCached: () => mailCached_(),
  getMailEnabled: async () => {
    if (!hasBackend()) return true;
    const r = await api('getMailEnabled', {});
    const on = !!(r && r.enabled);
    try { localStorage.setItem(MAIL_KEY, on ? 'true' : 'false'); } catch { /* ignore */ }
    return on;
  },
  setMailEnabled: async (enabled) => {
    // Cache immediately so writes made right after the toggle carry the new intent.
    try { localStorage.setItem(MAIL_KEY, enabled ? 'true' : 'false'); } catch { /* ignore */ }
    if (!hasBackend()) return enabled;
    const r = await api('setMailEnabled', { enabled: !!enabled });
    const on = !!(r && r.enabled);
    try { localStorage.setItem(MAIL_KEY, on ? 'true' : 'false'); } catch { /* ignore */ }
    return on;
  },

  // Upload a cropped photo (data URI) to Google Drive and get back a stable URL
  // to store on the devotee record instead of the heavy base64 string (#107).
  // Falls back to the original data URI if there's no backend or the upload fails,
  // so photos still work offline / before the backend is redeployed.
  uploadPhoto: async (dataUri, id = '') => {
    if (!hasBackend() || !dataUri || dataUri.indexOf('data:') !== 0) return dataUri;
    try {
      const r = await api('uploadPhoto', { dataUri, id });
      return (r && r.url) ? r.url : dataUri;
    } catch { return dataUri; }
  },

  // Upload a Ghari challan (image OR PDF data URI) to Google Drive and return a
  // stable URL. Unlike uploadPhoto it preserves the file type (so a PDF stays a
  // PDF) and files it under akshar-connect/ghari-challan. Falls back to the data
  // URI if there's no backend or the upload fails, so nothing is ever lost.
  uploadChallan: async (dataUri, id = '') => {
    if (!hasBackend() || !dataUri || dataUri.indexOf('data:') !== 0) return dataUri;
    try {
      const r = await api('uploadChallan', { dataUri, id });
      return (r && r.url) ? r.url : dataUri;
    } catch { return dataUri; }
  },

  // ---- Push notifications & announcements ----
  // Register this device's FCM token so the backend can push to it.
  registerPushToken: async ({ token, devoteeId = '', mobile = '', name = '', platform = '' }) => {
    if (!hasBackend() || !token) return false;
    try { const r = await api('registerPushToken', { token, devoteeId, mobile, name, platform }); return !!(r && r.ok); } catch { return false; }
  },
  // Latest announcements (admin posts). Cached from bootstrap for instant render.
  getAnnouncements: async () => {
    if (!hasBackend()) return DB.announcements || [];
    try { const r = await api('getAnnouncements', {}); if (r && r.announcements) { DB.announcements = r.announcements; saveCache(); } return DB.announcements || []; } catch { return DB.announcements || []; }
  },
  getCachedAnnouncements: () => DB.announcements || [],
  // ── Per-user "mark as read" for push notifications ─────────────────────────
  // Read state is kept on the device (localStorage) so a read notification is
  // hidden instantly and stays hidden on future opens — important because ~3 pushes
  // a day would otherwise pile up. The action is ALSO logged to the backend (best
  // effort) so admins can see who read what in the notification logs.
  getReadNotifIds: () => {
    try { return new Set(JSON.parse(localStorage.getItem('ac_notif_read_v1') || '[]')); } catch { return new Set(); }
  },
  isNotifRead: (id) => { try { return dataService.getReadNotifIds().has(String(id)); } catch { return false; } },
  markNotificationRead: (a) => {
    const id = String((a && a.id) || a || '');
    if (!id) return;
    try {
      const set = dataService.getReadNotifIds(); set.add(id);
      localStorage.setItem('ac_notif_read_v1', JSON.stringify([...set]));
    } catch { /* ignore */ }
    // Log the action to the backend (fire-and-forget; works offline → just skipped).
    if (hasBackend()) {
      try { api('logNotifRead', { announcementId: id, title: (a && a.title) || '', name: actorLabel(), by: actorLabel() }).catch(() => {}); } catch { /* ignore */ }
    }
    try { logActivity_('notif-read', '', `marked notification read${a && a.title ? ` — "${a.title}"` : ''}`); } catch { /* ignore */ }
    try { window.dispatchEvent(new CustomEvent('ac-notif-read', { detail: { id } })); } catch { /* ignore */ }
  },
  // Admin: who marked which notifications as read (notification logs).
  getNotifReads: async (limit = 100) => {
    if (!hasBackend()) return [];
    try { const r = await api('getNotifReads', { limit }); return (r && r.reads) || []; } catch { return []; }
  },
  // Admin: post an announcement (saved + pushed to matching devices).
  createAnnouncement: async ({ title, body, audience = 'all' }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('createAnnouncement', { title, body, audience, createdBy: actorLabel() });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to send.');
    logActivity_('announcement', '', `posted announcement "${title}" (sent to ${r.sent} device${r.sent === 1 ? '' : 's'})`);
    return r;
  },
  // Admin: send a push notification WITHOUT saving an announcement (not shown in
  // the in-app 🔔 list) — a pure manual notification.
  sendPushNotification: async ({ title, body, audience = 'all' }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('sendPush', { title, body, audience });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to send.');
    logActivity_('push', '', `sent a push notification "${title}" to ${r.sent} device${r.sent === 1 ? '' : 's'}`);
    return r;
  },
  // Staff: send a push reminder to a specific list of mobile numbers (the devotees
  // on a follow-up drive, or their karyakartas). Each number's registered devices
  // get the push; numbers without a device are simply skipped.
  sendFollowupReminder: async ({ title, body, mobiles = [] }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('sendFollowupReminder', { title, body, mobiles });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to send.');
    logActivity_('push', '', `sent a follow-up reminder "${title}" to ${r.reached || 0} recipient${r.reached === 1 ? '' : 's'}`);
    return r;
  },
  // Admin: edit an announcement's text (does not re-push).
  updateAnnouncement: async (row) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('update', { collection: 'Announcements', keyField: 'id', key: row.id, row });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to save.');
    return r;
  },
  // Admin: delete an announcement.
  deleteAnnouncement: async (id) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    return api('remove', { collection: 'Announcements', keyField: 'id', key: id });
  },

  // Record this device/user's notification-permission response (for the admin report).
  logPushStatus: async ({ devoteeId = '', mobile = '', name = '', status = '', platform = '' }) => {
    if (!hasBackend() || !status) return false;
    const key = devoteeId || mobile;
    if (!key) return false;
    try { const r = await api('logPushStatus', { key, devoteeId, mobile, name, status, platform }); return !!(r && r.ok); } catch { return false; }
  },
  // Admin: everyone's notification-permission status.
  getPushStatus: async () => {
    if (!hasBackend()) return [];
    try { const r = await api('getPushStatus', {}); return (r && r.status) || []; } catch { return []; }
  },

  // Push delivery log — each notification sent (what it was about + totals).
  getPushLog: async (limit = 50) => {
    if (!hasBackend()) return [];
    try { const r = await api('getPushLog', { limit }); return (r && r.log) || []; } catch { return []; }
  },
  // The devotees one notification reached — each with received + clicked status.
  getPushRecipients: async (nid) => {
    if (!hasBackend()) return [];
    try { const r = await api('getPushRecipients', { nid }); return (r && r.recipients) || []; } catch { return []; }
  },

  // ---- Vato (daily Gujarati/English teachings) ----
  getCachedVato: () => { try { return JSON.parse(localStorage.getItem('ac-vato') || '[]'); } catch { return []; } },
  getVato: async () => {
    if (!hasBackend()) return dataService.getCachedVato();
    try {
      const r = await api('getVato', {});
      if (r && Array.isArray(r.vato)) { try { localStorage.setItem('ac-vato', JSON.stringify(r.vato)); } catch (e) {} return r.vato; }
    } catch { /* offline */ }
    return dataService.getCachedVato();
  },

  // ---- Attendance (read-only from the external attendance sheet, our group only) ----
  // Last attendance result cached locally so the page shows instantly (then refreshes).
  getCachedGroupAttendance: () => { try { return JSON.parse(localStorage.getItem('ac-attendance') || 'null'); } catch { return null; } },
  getGroupAttendance: async () => {
    if (!hasBackend()) return null;
    try {
      const r = await api('getGroupAttendance', {});
      if (r && r.ok) { try { localStorage.setItem('ac-attendance', JSON.stringify(r)); } catch (e) {} return r; }
      return null;
    } catch { return null; }
  },

  // ---- Feed (community photo/video posts) ----
  // Upload one media item (image or short video data URI) to Drive and get a
  // stable URL. Falls back to the data URI if there's no backend / upload fails.
  uploadFeedMedia: async (dataUri, id = '') => {
    if (!hasBackend() || !dataUri || dataUri.indexOf('data:') !== 0) return { url: dataUri, mediaType: dataUri.indexOf('data:video') === 0 ? 'video' : 'image' };
    try {
      const r = await api('uploadFeedMedia', { dataUri, id });
      if (r && r.url) return { url: r.url, mediaType: r.mediaType || 'image' };
    } catch { /* fall through */ }
    return { url: dataUri, mediaType: dataUri.indexOf('data:video') === 0 ? 'video' : 'image' };
  },
  // Create a post. `media` = array of { type, url }.
  createPost: async ({ authorId, authorName = '', authorMobile = '', caption = '', description = '', media = [] }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('createPost', { authorId, authorName, authorMobile, caption, description, mediaJson: JSON.stringify(media || []) });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to post.');
    try { logActivity_('feed', '', `posted to the feed`); } catch (e) {}
    return r.post;
  },
  // Paginated feed (newest first). `before` = a createdOn cursor for "load more".
  getFeed: async ({ before = '', limit = 15, devoteeId = '' } = {}) => {
    if (!hasBackend()) return { posts: [], hasMore: false, liked: [] };
    try {
      const r = await api('getFeed', { before, limit, devoteeId });
      return { posts: (r && r.posts) || [], hasMore: !!(r && r.hasMore), liked: (r && r.liked) || [] };
    } catch { return { posts: [], hasMore: false, liked: [] }; }
  },
  deletePost: async (id, { requesterId = '', isAdmin = false } = {}) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('deletePost', { id, requesterId, isAdmin: isAdmin ? '1' : '' });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to delete.');
    return true;
  },
  // Edit a post's text (author or admin — enforced on the server by author match).
  editPost: async (id, { caption = '', description = '', requesterId = '', isAdmin = false } = {}) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('editPost', { id, caption, description, requesterId, isAdmin: isAdmin ? '1' : '' });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to edit.');
    try { logActivity_('update-feed', '', `edited a feed post`); } catch (e) {}
    return r.post || true;
  },
  toggleFeedLike: async ({ postId, devoteeId, name = '', on }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('toggleLike', { postId, devoteeId, name, on: on ? '1' : '' });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed.');
    return { liked: r.liked, likeCount: r.likeCount };
  },
  getFeedComments: async (postId) => {
    if (!hasBackend() || !postId) return [];
    try { const r = await api('getComments', { postId }); return (r && r.comments) || []; } catch { return []; }
  },
  addFeedComment: async ({ postId, authorId, authorName = '', text }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('addComment', { postId, authorId, authorName, text });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to comment.');
    return { comment: r.comment, commentCount: r.commentCount };
  },
  deleteFeedComment: async (id, { requesterId = '', isAdmin = false } = {}) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('deleteComment', { id, requesterId, isAdmin: isAdmin ? '1' : '' });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to delete.');
    return true;
  },

  // ---- Email (staff → devotees) ----
  // Send a personalized email to a list of recipients ({ email, name }). The
  // backend sends each individually (so {name}/{firstName} personalize per person)
  // and records the campaign for history. Returns { sent, failed, skipped, quotaLeft }.
  sendEmail: async ({ subject, body, recipients, audience = '', createdBy = '' }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('sendEmail', { subject, body, recipients: JSON.stringify(recipients || []), audience, createdBy });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to send.');
    try { logActivity_('email', '', `sent email "${subject}" to ${r.sent} recipient${r.sent === 1 ? '' : 's'}`); } catch (e) {}
    return r;
  },
  getEmailQuota: async () => {
    if (!hasBackend()) return 0;
    try { const r = await api('getEmailQuota', {}); return (r && r.quotaLeft) || 0; } catch { return 0; }
  },
  getEmailCampaigns: async () => {
    if (!hasBackend()) return [];
    try { const r = await api('getEmailCampaigns', {}); return (r && r.campaigns) || []; } catch { return []; }
  },
  // Reusable, staff-editable email templates.
  getEmailTemplates: async () => {
    if (!hasBackend()) return [];
    try { const r = await api('getEmailTemplates', {}); return (r && r.templates) || []; } catch { return []; }
  },
  saveEmailTemplate: async ({ id = '', name, subject = '', body = '' }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('saveEmailTemplate', { id, name, subject, body, actor: actorLabel() });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to save template.');
    return r.template;
  },
  deleteEmailTemplate: async (id) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('deleteEmailTemplate', { id });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to delete template.');
    return true;
  },

  // ---- Swadhyay (daily spiritual-practice log) ----
  // Save today's (or any day's) Swadhyay for the current user. Upserts by day.
  saveSwadhyay: async ({ devoteeId, mobile = '', name = '', date, bhajanMin = 0, bhajanTime = '', listenMin = 0, readMin = 0 }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    // Remember the latest value locally so it survives a page/tab remount even if
    // the backend read lags behind this write.
    swadhyayLocal_[devoteeId + '|' + date] = { devoteeId, mobile, name, date, bhajanMin, bhajanTime, listenMin, readMin };
    const r = await api('saveSwadhyay', { devoteeId, mobile, name, date, bhajanMin, bhajanTime, listenMin, readMin });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to save.');
    // Let other open modules (e.g. the Calendar) live-sync this change.
    try { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('ac-swadhyay-saved', { detail: r.row })); } catch (e) {}
    return r.row;
  },
  // My recent Swadhyay entries (most recent first), with any just-saved rows from
  // this session overlaid on top — so a save always shows even if the backend
  // read briefly lags behind the write.
  getMySwadhyay: async (devoteeId, limit = 120) => {
    if (!hasBackend() || !devoteeId) return overlaySwadhyay_(devoteeId, []);
    try { const r = await api('getSwadhyay', { devoteeId, limit }); return overlaySwadhyay_(devoteeId, (r && r.entries) || []); }
    catch { return overlaySwadhyay_(devoteeId, []); }
  },
  // Admin: everyone's Swadhyay entries (for the group report / leaderboard).
  getAllSwadhyay: async (limit = 5000) => {
    if (!hasBackend()) return [];
    try { const r = await api('getSwadhyay', { all: '1', limit }); return (r && r.entries) || []; } catch { return []; }
  },

  // ---- Seva (karyakarta visit log) ----
  saveSeva: async (seva) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('saveSeva', { ...seva, createdBy: actorLabel() });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to save.');
    try { logActivity_('seva', seva.visitedName || '', `logged seva${seva.visitedName ? ' at ' + seva.visitedName + "'s home" : ''}`); } catch (e) {}
    _sevaByDevotee.clear(); // a new/edited seva can change any profile's history
    return r.row;
  },
  deleteSeva: async (id) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    _sevaByDevotee.clear();
    return api('deleteSeva', { id });
  },
  // Seva done BY a karyakarta, or RECEIVED by a visited devotee (pass one id).
  getSeva: async ({ karyakartaId = '', visitedId = '', limit = 300 } = {}) => {
    if (!hasBackend() || (!karyakartaId && !visitedId)) return [];
    try { const r = await api('getSeva', { karyakartaId, visitedId, limit }); return (r && r.entries) || []; } catch { return []; }
  },
  // A devotee's full seva history (done + received) in ONE request, cached — so a
  // profile's Seva section opens instantly. The old path made two separate Apps
  // Script round-trips (each scanning the whole Seva sheet) on every profile open;
  // this fetches both sides at once (the backend already ORs karyakartaId/visitedId),
  // splits them client-side, and serves re-opens from a short-lived in-memory cache.
  // Synchronous cache peek — returns the cached { done, received } for a devotee if
  // present (any age), else null. Lets the profile paint seva history instantly on a
  // re-open while a fresh copy loads in the background.
  peekSevaForDevotee: (devoteeId) => {
    const c = _sevaByDevotee.get(String(devoteeId || ''));
    return c ? { done: c.done, received: c.received } : null;
  },
  getSevaForDevotee: async (devoteeId, { force = false } = {}) => {
    const id = String(devoteeId || '');
    if (!hasBackend() || !id) return { done: [], received: [] };
    const cached = _sevaByDevotee.get(id);
    if (!force && cached && (Date.now() - cached.ts) < 120000) return cached;
    try {
      const r = await api('getSeva', { karyakartaId: id, visitedId: id, limit: 300 });
      const all = (r && r.entries) || [];
      const inComp = (s) => String(s.companionsJson || '').indexOf('"' + id + '"') >= 0;
      const done = all.filter((s) => String(s.karyakartaId) === id || inComp(s));
      const doneIds = new Set(done.map((s) => s.id));
      const received = all.filter((s) => String(s.visitedId) === id && !doneIds.has(s.id));
      const out = { done, received, ts: Date.now() };
      _sevaByDevotee.set(id, out);
      return out;
    } catch { return cached || { done: [], received: [] }; }
  },

  // ---- Calendar plans (planned/done activities) ----
  savePlan: async (plan) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('savePlan', plan);
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Failed to save.');
    return r.row;
  },
  getPlans: async (devoteeId) => {
    if (!hasBackend() || !devoteeId) return [];
    try { const r = await api('getPlans', { devoteeId }); return (r && r.plans) || []; } catch { return []; }
  },
  deletePlan: async (id) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    return api('deletePlan', { id });
  },

  // Leave a trail of what the user was doing, so even an opaque "Script error."
  // (cross-origin, no stack) still arrives with context: which screen, what they
  // just tapped. Kept in a small ring buffer in memory (and mirrored to a storage
  // key so it survives the error-triggered reload on iOS).
  breadcrumb: (msg) => {
    try {
      const b = { t: new Date().toISOString().slice(11, 19), m: String(msg || '').slice(0, 80) };
      breadcrumbs_.push(b); if (breadcrumbs_.length > 15) breadcrumbs_.shift();
      try { sessionStorage.setItem('ac-breadcrumbs', JSON.stringify(breadcrumbs_)); } catch { /* ignore */ }
    } catch { /* never throw from a breadcrumb */ }
  },

  // Fire-and-forget: email the admin when a user hits a runtime error. The extra
  // context (route, online state, build, breadcrumbs) is folded into the `stack`
  // field so it reaches the existing error email without a backend change.
  reportError: (info) => {
    try {
      if (!hasBackend()) return;
      const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}');
      let crumbs = breadcrumbs_;
      try { if (!crumbs.length) crumbs = JSON.parse(sessionStorage.getItem('ac-breadcrumbs') || '[]'); } catch { /* ignore */ }
      const ctx = [
        `route: ${(typeof location !== 'undefined' && (location.hash || location.pathname)) || '—'}`,
        `online: ${typeof navigator !== 'undefined' ? (navigator.onLine ? 'yes' : 'no') : '?'}`,
        `build: ${(typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev')}`,
        `viewport: ${typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '?'}`,
        crumbs.length ? `recent:\n  ${crumbs.map(c => `${c.t} ${c.m}`).join('\n  ')}` : '',
      ].filter(Boolean).join('\n');
      const rawStack = String(info?.stack || '').trim();
      const stack = [rawStack, '--- context ---', ctx].filter(Boolean).join('\n').slice(0, 4000);
      const body = JSON.stringify({
        action: 'logError',
        user: sess?.name || '', mobile: sess?.mobile || '',
        message: String(info?.message || info || '').slice(0, 500),
        stack,
        page: info?.page || (typeof location !== 'undefined' ? (location.hash || location.href) : ''),
        ua: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        time: new Date().toISOString(),
      });
      fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, keepalive: true }).catch(() => {});
    } catch (e) { /* never throw from the error reporter */ }
  },

  loginWithPassword: async (mobile, password) => {
    let user = DB.users.find(u => String(u.mobile) === String(mobile) && u.password === password);
    if (!user) throw new Error('Invalid Mobile Number or Password.');
    user = saveSession_(user);
    return { success: true, user };
  },

  requestOtp: async (mobile) => {
    if (!mobile || mobile.length !== 10) throw new Error('Please enter a valid 10-digit mobile number.');
    return { success: true, otp: '123456', message: 'OTP sent to WhatsApp +91 ' + mobile };
  },
  verifyOtp: async (mobile, otp) => {
    if (otp !== '123456') throw new Error('Invalid OTP. Use demo OTP: 123456');
    return { success: true };
  },

  completeSetup: async (mobile, password, pin) => {
    const idx = DB.users.findIndex(u => String(u.mobile) === String(mobile));
    const user = {
      mobile, password, pin,
      role: idx >= 0 ? DB.users[idx].role : 'Devotee',
      name: idx >= 0 ? DB.users[idx].name : 'Satsangi Devotee'
    };
    if (idx >= 0) DB.users[idx] = user; else DB.users.push(user);
    saveCache(); push('upsertUser', user);
    const saved = saveSession_(user);
    return { success: true, user: saved };
  },

  getUsers: () => DB.users,

  addUser: (u) => {
    const user = { mobile:String(u.mobile||'').trim(), pin:String(u.pin||'').trim(), password:u.password||'', role:u.role||'Devotee', name:u.name||'Satsangi Devotee' };
    const idx = DB.users.findIndex(x=>String(x.mobile)===user.mobile);
    if(idx>=0) DB.users[idx]=user; else DB.users.push(user);
    saveCache();
    push('upsertUser', user);
    return user;
  },

  // Create or edit a system user (Admin). Merges with the existing record so a
  // partial edit (e.g. just the role) keeps the pin/password.
  saveUser: (u) => {
    const mobile = String(u.mobile || '').trim();
    const idx = DB.users.findIndex(x => String(x.mobile) === mobile);
    const cur = idx >= 0 ? DB.users[idx] : {};
    const user = {
      mobile,
      name: (u.name ?? cur.name) || 'Satsangi Devotee',
      role: (u.role ?? cur.role) || 'Devotee',
      pin: (u.pin !== undefined && u.pin !== '') ? String(u.pin) : (cur.pin || ''),
      password: (u.password !== undefined && u.password !== '') ? u.password : (cur.password || ''),
      modules: (u.modules !== undefined) ? String(u.modules || '') : (cur.modules || ''),
    };
    if (idx >= 0) DB.users[idx] = user; else DB.users.push(user);
    saveCache();
    // Send only the fields we intend to change (backend merges the rest).
    const payload = { mobile, name: user.name, role: user.role };
    if (u.pin !== undefined && u.pin !== '') payload.pin = String(u.pin);
    if (u.password !== undefined && u.password !== '') payload.password = u.password;
    if (u.modules !== undefined) payload.modules = String(u.modules || '');
    push('upsertUser', payload);
    return user;
  },

  deleteUserAndSync: async (mobile) => {
    DB.users = DB.users.filter(x => String(x.mobile) !== String(mobile));
    saveCache();
    if (hasBackend()) await api('deleteUser', { mobile: String(mobile) });
  },

  // Change the signed-in user's own password and/or PIN. Works for staff and
  // devotees; for a devotee (no Users row yet) it creates one so they can then
  // also sign in with the new password/PIN.
  changeMyCredentials: async ({ password, pin } = {}) => {
    const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (!sess || !sess.mobile) throw new Error('You must be signed in.');
    const payload = { mobile: String(sess.mobile), name: sess.name, role: sess.role || 'Devotee' };
    if (password) payload.password = password;
    if (pin) payload.pin = String(pin);
    if (!password && !pin) throw new Error('Enter a new password or PIN.');
    if (hasBackend()) await api('upsertUser', payload);
    // reflect locally
    const idx = DB.users.findIndex(x => String(x.mobile) === String(sess.mobile));
    const merged = { ...(idx >= 0 ? DB.users[idx] : {}), ...payload };
    if (idx >= 0) DB.users[idx] = merged; else DB.users.push(merged);
    const newSess = { ...sess, ...(password ? { password } : {}), ...(pin ? { pin: String(pin) } : {}) };
    localStorage.setItem(SESSION_KEY, JSON.stringify(newSess));
    saveCache();
    return { success: true, user: newSess };
  },

  // Canonicalize the role on read too, so a session saved before this fix (or by
  // an older build) with a drifted role is corrected without requiring re-login.
  getCurrentSession: () => {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return s ? { ...s, role: canonRole_(s.role) } : s;
  },
  logout: () => { logActivity_('logout', '', `logged out (${deviceLabel_()})`); localStorage.removeItem(SESSION_KEY); },

  // Who is acting right now — used to stamp createdBy / updatedBy. Returns a
  // stable, human-readable identity "Name (mobile)" so the actor is unambiguous
  // even when two people share a name. Falls back to 'System' when signed out.
  currentActor: () => actorLabel(),

  // Does this user (session object or Users row) have a given module grant?
  // Admins implicitly have every module; others need it listed in `modules`.
  hasModule: (u, key) => {
    if (!u) return false;
    const role = String(u.role || '').trim().toLowerCase();
    if (role === 'admin') return true;
    // Sevaks can view the Ghari module (read-only; enforced in the UI).
    if (role === 'sevak' && String(key).toLowerCase() === 'ghari') return true;
    return String(u.modules || '').split(/[,|]/).map(s => s.trim().toLowerCase()).includes(String(key).toLowerCase());
  },

  // ---- Devotee edit history (old↔new) + revert ----
  getDevoteeLog: async (devoteeId) => {
    if (!hasBackend() || !devoteeId) return [];
    try { const r = await api('getDevoteeLog', { devoteeId }); return (r && r.logs) || []; } catch { return []; }
  },
  devoteeRevert: async (logId, actor = '') => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('devoteeRevert', { logId, actor });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Could not revert.');
    try { await bootstrap(); saveCache(); if (typeof window !== 'undefined') window.dispatchEvent(new Event('ac-data-refreshed')); } catch (e) {}
    return r.restored;
  },
  // Fill blank family-member addresses from their family head. dryRun first to
  // preview the count, then run for real. On success the local cache is refreshed
  // so the directory reflects the change without a reload.
  backfillFamilyAddresses: async ({ dryRun = false } = {}) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('backfillFamilyAddresses', dryRun ? { dryRun: '1' } : {});
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Could not backfill addresses.');
    if (!dryRun && r.changed) {
      try { await bootstrap(); saveCache(); if (typeof window !== 'undefined') window.dispatchEvent(new Event('ac-data-refreshed')); } catch (e) {}
    }
    return r.changed || 0;
  },

  // ---- Area GPS locations (Seva Route — Annakut padhramani) ----
  // One pin {area, lat, lng} per area, cached locally so the Seva Route page paints
  // instantly (and keeps working offline) while a fresh copy loads in the background.
  getCachedAreaLocations: () => {
    try { return JSON.parse(localStorage.getItem('ac_area_locations_v1') || '[]'); } catch { return []; }
  },
  getAreaLocations: async () => {
    if (!hasBackend()) return dataService.getCachedAreaLocations();
    try {
      const r = await api('getAreaLocations', {});
      if (r && Array.isArray(r.locations)) {
        try { localStorage.setItem('ac_area_locations_v1', JSON.stringify(r.locations)); } catch { /* ignore */ }
        return r.locations;
      }
    } catch { /* offline — fall through to cache */ }
    return dataService.getCachedAreaLocations();
  },
  // Save (or clear, with blank lat/lng) one area's pin. Updates the local cache
  // immediately so the UI reflects the change even before the backend acks.
  setAreaLocation: async ({ area, lat, lng }) => {
    if (!hasBackend()) throw new Error('No backend configured.');
    const r = await api('setAreaLocation', { area, lat, lng, updatedBy: actorLabel() });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Could not save the area location.');
    try {
      const list = dataService.getCachedAreaLocations().filter(a => String(a.area) !== String(area));
      list.push(r.row);
      localStorage.setItem('ac_area_locations_v1', JSON.stringify(list));
    } catch { /* ignore */ }
    try { logActivity_('area-gps', area, `set GPS pin for area ${area}`); } catch { /* ignore */ }
    return r.row;
  },

  // Geocode a free-text address to { lat, lng } via the backend (Apps Script Maps —
  // no API key needed). Throws with a friendly message if nothing matches.
  geocodeAddress: async (address) => {
    if (!hasBackend()) throw new Error('You must be online to look up an address.');
    const r = await api('geocodeAddress', { address });
    if (!(r && r.ok)) throw new Error((r && r.error) || 'Could not find that address.');
    return { lat: r.lat, lng: r.lng, formatted: r.formatted || '' };
  },

  // ---- Devotees ----
  // Dedupe by id before handing the list out: a duplicate id in the sheet (e.g.
  // the same devotee entered twice) otherwise produces duplicate React keys,
  // which leak a phantom row into unrelated searches/lists. Keep the more
  // complete record. Memoised on DB.devotees identity so the reference is stable.
  getDevotees: () => {
    if (_ddCache.src !== DB.devotees) _ddCache = { src: DB.devotees, out: dedupeDevoteesById_(DB.devotees) };
    return _ddCache.out;
  },
  getDevoteeById: (id) => DB.devotees.find(d => d.id === id) || null,

  addDevotee: (devotee) => {
    const nextNum = DB.devotees.reduce((m, d) => { const n = parseInt(String(d.id || '').replace(/\D/g, ''), 10); return (!isNaN(n) && n > m) ? n : m; }, 0) + 1; // max existing id + 1 — collision-proof (#145)
    const now = new Date().toISOString();
    const newDevotee = normalizeDevotee({
      ...devotee,
      id: `HPP-${nextNum}`,
      attendanceRate: devotee.attendanceRate ?? 0,
      status: devotee.status || 'Active',
      oldNew: devotee.oldNew || 'New', // newly added devotees default to New
      createdOn: now, updatedOn: now, createdBy: actorLabel(), updatedBy: actorLabel(),
    });
    DB.devotees.unshift(newDevotee); saveCache();
    push('insert', { collection: 'Devotees', row: toBackendRow(newDevotee) });
    return newDevotee;
  },

  updateDevotee: (id, updatedFields) => {
    const idx = DB.devotees.findIndex(d => d.id === id);
    if (idx === -1) return null;
    const prev = DB.devotees[idx];
    const merged = normalizeDevotee({ ...prev, ...updatedFields, updatedOn: new Date().toISOString(), updatedBy: actorLabel() });
    DB.devotees[idx] = merged; saveCache();
    push('update', { collection: 'Devotees', keyField: 'id', key: id, row: toBackendRow(merged), changed: changedFieldKeys_(prev, merged) });
    return merged;
  },

  /** Save devotee and wait for live sheet sync (for user-facing success/error alerts). */
  updateDevoteeAndSync: async (id, updatedFields) => {
    const idx = DB.devotees.findIndex(d => d.id === id);
    if (idx === -1) throw new Error('Devotee record not found.');
    const prev = DB.devotees[idx];
    const merged = normalizeDevotee({ ...prev, ...updatedFields, updatedOn: new Date().toISOString(), updatedBy: actorLabel() });
    DB.devotees[idx] = merged;
    saveCache();
    // Optimistic: return immediately; the write syncs in the background (with retry).
    // A freshly-picked photo is still a base64 data URI — never push that to the
    // sheet. Send the row with the photo blanked, then upload it to Drive in the
    // background and persist ONLY the resulting Drive URL.
    const photoData = String(merged.photo || '');
    const pushRow = toBackendRow(merged);
    const changedKeys = changedFieldKeys_(prev, merged);
    if (photoData.indexOf('data:') === 0) { pushRow.photo = String(prev.photo || '').indexOf('data:') === 0 ? '' : (prev.photo || ''); }
    push('update', { collection: 'Devotees', keyField: 'id', key: id, row: pushRow, changed: changedKeys });
    if (photoData.indexOf('data:') === 0) queuePhotoUpload_(id, photoData, merged.mobile);
    const changed = humanList_(changedFieldLabels_(prev, merged));
    if (changed) logActivity_('update-devotee', merged.name, `updated ${changed} of ${merged.name}`);
    return merged;
  },

  addDevoteeAndSync: async (devotee) => {
    const nextNum = DB.devotees.reduce((m, d) => { const n = parseInt(String(d.id || '').replace(/\D/g, ''), 10); return (!isNaN(n) && n > m) ? n : m; }, 0) + 1; // max existing id + 1 — collision-proof (#145)
    const now = new Date().toISOString();
    const id = `HPP-${nextNum}`;
    // A primary member (family head) starts a new family — assign the next
    // sequential Family ID (FAM + max existing FAM number + 1), e.g. FAM202.
    const isPrimary = devotee.type === 'Primary' || !devotee.type;
    const familyId = devotee.familyId || (isPrimary ? nextFamilyId_() : '');
    const newDevotee = normalizeDevotee({
      ...devotee,
      id,
      familyId,
      attendanceRate: devotee.attendanceRate ?? 0,
      status: devotee.status || 'Active',
      oldNew: devotee.oldNew || 'New', // newly added devotees default to New
      createdOn: now, updatedOn: now,
      // Always stamp the acting user centrally so audit columns are reliable,
      // regardless of what the caller passed (fixes empty createdBy).
      createdBy: devotee.createdBy || actorLabel(),
      updatedBy: actorLabel(),
    });
    DB.devotees.unshift(newDevotee);
    saveCache();
    // Optimistic: return immediately; the insert syncs in the background (with retry).
    // Never push a base64 photo to the sheet — insert with the photo blank, then
    // upload to Drive in the background and fill in ONLY the Drive URL.
    const photoData = String(newDevotee.photo || '');
    const pushRow = toBackendRow(newDevotee);
    if (photoData.indexOf('data:') === 0) pushRow.photo = '';
    push('insert', { collection: 'Devotees', row: pushRow });
    if (photoData.indexOf('data:') === 0) queuePhotoUpload_(newDevotee.id, photoData, newDevotee.mobile);
    const kind = newDevotee.yuvakType ? newDevotee.yuvakType.toLowerCase() : 'devotee';
    logActivity_('add-devotee', newDevotee.name, `added new ${kind} namely ${newDevotee.name}`);
    return newDevotee;
  },

  // Assign/unassign a single tag; returns the updated devotee.
  bulkUpdateTagsAndSync: async (ids, tagsToAdd, tagsToRemove) => {
    const now = new Date().toISOString();
    const user = actorLabel();
    const toSync = [];
    ids.forEach(id => {
      const idx = DB.devotees.findIndex(d => d.id === id);
      if (idx !== -1) {
        let tags = DB.devotees[idx].tags || [];
        tags = [...new Set([...tags, ...tagsToAdd])];
        tags = tags.filter(t => !tagsToRemove.includes(t));
        DB.devotees[idx] = normalizeDevotee({ ...DB.devotees[idx], tags, updatedOn: now, updatedBy: user });
        toSync.push(DB.devotees[idx]);
      }
    });
    // New array reference so getDevotees()'s identity cache rebuilds with the new tags.
    if (toSync.length) DB.devotees = DB.devotees.slice();
    saveCache();
    // One batched background request instead of one per devotee.
    if (toSync.length) { push('bulkUpdateTags', { ids, tagsToAdd, tagsToRemove, updatedBy: user }); logActivity_('bulk-tags', '', `updated tags on ${toSync.length} devotee(s)`); }
  },

  // Replace the full tag array for several devotees at once. `entries` is
  // [{ id, tags }] — used by the swipe-through bulk tagger where each devotee
  // gets its own complete tag set. Only devotees whose tags actually changed
  // are synced to the backend.
  bulkSetTagsAndSync: async (entries) => {
    const now = new Date().toISOString();
    const user = actorLabel();
    const toSync = [];
    entries.forEach(({ id, tags }) => {
      const idx = DB.devotees.findIndex(d => d.id === id);
      if (idx === -1) return;
      const nextTags = parseTags(tags); // normalize/dedupe to valid keys
      const prev = DB.devotees[idx].tags || [];
      const changed = prev.length !== nextTags.length || prev.some(t => !nextTags.includes(t));
      if (!changed) return;
      DB.devotees[idx] = normalizeDevotee({ ...DB.devotees[idx], tags: nextTags, updatedOn: now, updatedBy: user });
      toSync.push(DB.devotees[idx]);
    });
    // New array reference so getDevotees()'s identity cache rebuilds with the new
    // tags — without this, callers re-read stale records right after saving.
    if (toSync.length) DB.devotees = DB.devotees.slice();
    saveCache();
    // One batched background request instead of one per devotee.
    if (toSync.length) { push('bulkSetTags', { rows: toSync.map(d => ({ id: d.id, tags: toBackendRow(d).tags })), updatedBy: user }); logActivity_('bulk-tags', '', `set tags on ${toSync.length} devotee(s)`); }
    return toSync.length;
  },

  setDevoteeTag: (id, tagKey, on, exclusiveKeys = []) => {
    const d = DB.devotees.find(x => x.id === id);
    if (!d) return null;
    let tags = withTag(d.tags, tagKey, on);
    // Remove mutually exclusive siblings when turning this tag on
    if (on) exclusiveKeys.forEach(k => { tags = withTag(tags, k, false); });
    return dataService.updateDevotee(id, { tags });
  },

  deleteDevotee: (id) => {
    const gone = DB.devotees.find(d => d.id === id);
    DB.devotees = DB.devotees.filter(d => d.id !== id); saveCache();
    push('remove', { collection: 'Devotees', keyField: 'id', key: id, name: gone?.name || '', actor: actorLabel() });
    if (gone) logActivity_('delete-devotee', gone.name, `deleted ${gone.name}`);
  },

  // ---- Sabhas & Attendance ----
  getSabhas: () => DB.sabhas,

  addSabha: (sabha) => {
    // Unique id — `SAB-2026-0${length+1}` collided: deleting/creating events or
    // the seeded Sabhas reused ids, so a brand-new event inherited another event's
    // follow-up records (showed phantom "contacted" counts). A timestamp id is
    // globally unique; guard against the (practically impossible) clash anyway.
    let id = `SAB-${Date.now()}`;
    while (DB.sabhas.some(s => s.id === id)) id = `SAB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newSabha = { ...sabha, id, type: sabha.type || 'Sabha', presentCount: 0, totalCount: DB.devotees.length, status: 'Scheduled' };
    DB.sabhas.unshift(newSabha); saveCache();
    push('insert', { collection: 'Sabhas', row: newSabha });
    logActivity_('add-event', newSabha.title, `created event "${newSabha.title}" (${newSabha.type}) on ${newSabha.date}`);
    return newSabha;
  },

  updateSabha: (id, fields) => {
    const idx = DB.sabhas.findIndex(s => s.id === id);
    if (idx === -1) return null;
    const merged = { ...DB.sabhas[idx], ...fields, id };
    DB.sabhas[idx] = merged; saveCache();
    push('update', { collection: 'Sabhas', keyField: 'id', key: id, row: merged });
    logActivity_('update-event', merged.title, `updated event "${merged.title}"`);
    return merged;
  },

  deleteSabha: (id) => {
    const gone = DB.sabhas.find(s => s.id === id);
    DB.sabhas = DB.sabhas.filter(s => s.id !== id);
    DB.followups = DB.followups.filter(f => f.eventId !== id);
    saveCache();
    push('remove', { collection: 'Sabhas', keyField: 'id', key: id });
    if (gone) logActivity_('delete-event', gone.title, `deleted event "${gone.title}"`);
  },

  // ---- Area master (admin) ----
  // Stored area records assign a number/label to an area name. The directory's
  // actual area strings live on devotee records; this is a lookup layer.
  getAreas: () => DB.areas,

  // Create or update an area by name (name is the key). Optimistic + background sync.
  saveAreaAndSync: async (name, { number = '', notes = '', prevName } = {}) => {
    const clean = String(name || '').trim();
    if (!clean) throw new Error('Area name is required.');
    const key = (prevName || clean).trim();
    const idx = DB.areas.findIndex(a => String(a.name).trim().toLowerCase() === key.toLowerCase());
    const row = { name: clean, number: String(number ?? '').trim(), notes: String(notes ?? '').trim() };
    if (idx >= 0) {
      DB.areas[idx] = { ...DB.areas[idx], ...row };
      saveCache();
      push('update', { collection: 'Areas', keyField: 'name', key, row });
    } else {
      DB.areas.push(row);
      saveCache();
      push('insert', { collection: 'Areas', row });
    }
    logActivity_('area', clean, `set area "${clean}" number to ${row.number || '—'}`);
    return row;
  },

  deleteAreaAndSync: async (name) => {
    const key = String(name || '').trim();
    DB.areas = DB.areas.filter(a => String(a.name).trim().toLowerCase() !== key.toLowerCase());
    saveCache();
    push('remove', { collection: 'Areas', keyField: 'name', key });
    logActivity_('area', key, `removed area "${key}" from Area Master`);
  },

  markAttendance: (sabhaId, devoteeId, present = true) => {
    const idx = DB.attendance.findIndex(l => l.sabhaId === sabhaId && l.devoteeId === devoteeId);
    if (idx >= 0) { DB.attendance[idx].present = present; DB.attendance[idx].timestamp = new Date().toISOString(); }
    else DB.attendance.push({ id: `ATT-${Date.now()}`, sabhaId, devoteeId, present, timestamp: new Date().toISOString() });
    const sabha = DB.sabhas.find(s => s.id === sabhaId);
    if (sabha) sabha.presentCount = DB.attendance.filter(l => l.sabhaId === sabhaId && l.present).length;
    saveCache();
    const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    push('markAttendance', { sabhaId, devoteeId, present, markedBy: sess ? sess.name : '' });
  },

  getAttendanceForSabha: (sabhaId) => DB.attendance.filter(l => l.sabhaId === sabhaId),

  // ---- Event Follow-ups ----
  // Events = Sabhas (each carries a `type`). One follow-up per (event, devotee).
  getEvents: () => DB.sabhas,
  getFollowups: () => DB.followups,
  getFollowupsForEvent: (eventId) => DB.followups.filter(f => f.eventId === eventId),
  getFollowup: (eventId, devoteeId) => DB.followups.find(f => f.eventId === eventId && f.devoteeId === devoteeId) || null,

  // Upsert a follow-up (channels/outcome/remark/assignment) for one devotee.
  saveFollowup: (eventId, devoteeId, fields) => {
    const idx = DB.followups.findIndex(f => f.eventId === eventId && f.devoteeId === devoteeId);
    const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    const base = idx >= 0 ? DB.followups[idx]
      : { id: `FUP-${Date.now()}-${devoteeId}`, eventId, devoteeId, assignedTo: '', call: false, inPerson: false, message: false, outcome: '', remark: '', manual: false };
    const rec = { ...base, ...fields, contactedOn: new Date().toISOString(), contactedBy: sess ? sess.name : '' };
    if (idx >= 0) DB.followups[idx] = rec; else DB.followups.push(rec);
    saveCache();
    push('saveFollowup', {
      eventId, devoteeId, assignedTo: rec.assignedTo,
      call: rec.call, inPerson: rec.inPerson, message: rec.message,
      outcome: rec.outcome, remark: rec.remark, contactedBy: rec.contactedBy,
      manual: !!rec.manual,
      // External entries (devoteeId 'EXT-…') carry their own name/mobile/karyakarta.
      ...(String(devoteeId).startsWith('EXT-') ? { extName: rec.extName || '', extMobile: rec.extMobile || '', extKaryakarta: rec.extKaryakarta || '' } : {}),
    });
    const dev = DB.devotees.find(d => d.id === devoteeId) || (rec.extName ? { name: rec.extName } : null);
    const ev = DB.sabhas.find(s => s.id === eventId);
    logActivity_('followup', dev?.name || devoteeId, `added follow-up for ${dev?.name || devoteeId}${ev ? ` (${ev.title})` : ''}${rec.outcome ? ` — ${rec.outcome}` : ''}`);
    return rec;
  },

  // Add an EXTERNAL entry to one drive — a person (e.g. a Samaiyo guest or child)
  // tracked in this event only, never created as a devotee record.
  addExternalFollowup: (eventId, { name, mobile = '', karyakarta = '', outcome = '', remark = '' }) => {
    const devoteeId = `EXT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    return dataService.saveFollowup(eventId, devoteeId, {
      manual: true, outcome, remark, assignedTo: karyakarta,
      extName: String(name || '').trim(), extMobile: String(mobile || '').replace(/\D/g, '').slice(-10), extKaryakarta: karyakarta,
    });
  },

  // Remove one follow-up record (used to delete an external entry from a drive).
  deleteFollowup: (eventId, devoteeId) => {
    DB.followups = DB.followups.filter(f => !(f.eventId === eventId && f.devoteeId === devoteeId));
    saveCache();
    push('deleteFollowup', { eventId, devoteeId });
  },

  // A follow-up counts as "contacted" if any channel is ticked or an outcome is set.
  isContacted: (f) => !!(f && (f.call || f.inPerson || f.message || f.outcome)),

  // Summary counts for an event over an audience (array of devotee ids).
  followupSummary: (eventId, audienceIds) => {
    const ids = audienceIds || DB.devotees.map(d => d.id);
    const map = {};
    DB.followups.filter(f => f.eventId === eventId).forEach(f => { map[f.devoteeId] = f; });
    const s = { total: ids.length, contacted: 0, coming: 0, notComing: 0, maybe: 0, pending: 0 };
    ids.forEach(id => {
      const f = map[id];
      if (f && (f.call || f.inPerson || f.message || f.outcome)) s.contacted++; else s.pending++;
      if (f) {
        if (f.outcome === 'Coming') s.coming++;
        else if (f.outcome === 'Not Coming') s.notComing++;
        else if (f.outcome === 'Maybe') s.maybe++;
      }
    });
    return s;
  },

  // ---- Thoughts ----
  getThoughts: () => DB.thoughts,

  // ---- CSV Export ----
  exportToCSV: (filename, rows) => {
    if (!rows || !rows.length) return;
    const keys = Object.keys(rows[0]);
    const csv = keys.join(',') + '\n' + rows.map(row => keys.map(k => {
      let cell = row[k] == null ? '' : row[k];
      cell = cell instanceof Date ? cell.toLocaleString() : cell.toString();
      cell = cell.replace(/"/g, '""');
      return /("|,|\n)/g.test(cell) ? `"${cell}"` : cell;
    }).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url); link.setAttribute('download', filename);
      link.style.visibility = 'hidden'; document.body.appendChild(link); link.click(); document.body.removeChild(link);
    }
  }
};
