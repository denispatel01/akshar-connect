// ===========================================================================
// Akshar Connect — Doctor directory (offline-first, for every devotee)
// ---------------------------------------------------------------------------
// Read-first: the list is cached in localStorage so it opens instantly and
// works in an emergency even with no signal. Admin/Sevak can add/edit/delete.
// Favourites are per-device (localStorage).
// ===========================================================================
import { backendApi, backendOnline, dataService } from './dataService';

const DOCTORS_KEY = 'ac_doctors_v1';
const FAV_KEY = 'ac_doctor_favs_v1';
const LIVE_KEY = 'ac_doctors_live_v1';
const MEM = { doctors: null, favs: null, live: null };

const nowISO_ = () => new Date().toISOString();
const actor_ = () => { try { return dataService.currentActor ? dataService.currentActor() : ''; } catch { return ''; } };
function read_(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } }
function write_(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }

const doctors_ = () => (MEM.doctors || (MEM.doctors = read_(DOCTORS_KEY, [])));
const favs_ = () => (MEM.favs || (MEM.favs = read_(FAV_KEY, [])));
const saveDoctors_ = () => write_(DOCTORS_KEY, doctors_());
const saveFavs_ = () => write_(FAV_KEY, favs_());
const emit_ = (d) => { try { window.dispatchEvent(new CustomEvent('ac-doctors-changed', { detail: d })); } catch { /* non-browser */ } };

const parse_ = (d) => ({
  ...d,
  mobiles: (() => { try { return Array.isArray(d.mobiles) ? d.mobiles : JSON.parse(d.mobilesJson || '[]'); } catch { return []; } })(),
  featured: d.featured === true || d.featured === 'true',
});

let inited = false;
const readLive_ = () => (MEM.live != null ? MEM.live : (MEM.live = read_(LIVE_KEY, false)));
async function syncDown() {
  if (!backendOnline() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return { ok: false, offline: true };
  try {
    // Prefer the LIVE read from the shared Google Sheet so edits there flow through.
    // Fall back to the app's own Doctors tab if live isn't reachable.
    let res = await backendApi('getDoctorsLive', {}).catch(() => null);
    let live = true;
    if (!res || !res.ok || !Array.isArray(res.doctors)) { res = await backendApi('getDoctors', {}); live = false; }
    if (res && Array.isArray(res.doctors)) {
      MEM.doctors = res.doctors; saveDoctors_();
      MEM.live = live; write_(LIVE_KEY, live);
      emit_({ synced: true });
    }
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
}

function init() {
  if (inited) return; inited = true;
  doctors_(); favs_();
  try { window.addEventListener('online', () => syncDown()); } catch { /* non-browser */ }
  syncDown();
}

const doctorService = {
  init, syncDown,
  getDoctors: () => doctors_().map(parse_),
  getDoctor: (id) => { const d = doctors_().find(x => String(x.id) === String(id)); return d ? parse_(d) : null; },

  // Distinct specialties / areas for filter chips (sorted, non-empty).
  specialties: () => [...new Set(doctors_().map(d => String(d.specialty || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
  areas: () => [...new Set(doctors_().map(d => String(d.area || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),

  // Favourites (per device).
  isFav: (id) => favs_().includes(String(id)),
  toggleFav: (id) => {
    const s = String(id); const cur = favs_();
    MEM.favs = cur.includes(s) ? cur.filter(x => x !== s) : [...cur, s];
    saveFavs_(); emit_({ fav: s }); return MEM.favs.includes(s);
  },

  saveDoctor: async ({ id, name, specialty, address, mobiles, reference, area, mapsUrl, notes, featured }) => {
    const did = id || `DOC-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const prev = doctors_().find(d => String(d.id) === String(did));
    const row = {
      id: did, name: String(name || ''), specialty: String(specialty || ''), address: String(address || ''),
      mobilesJson: JSON.stringify((mobiles || []).filter(Boolean)), reference: String(reference || ''),
      area: String(area || ''), mapsUrl: String(mapsUrl || ''), notes: String(notes || ''), featured: featured ? 'true' : '',
      createdBy: prev ? prev.createdBy : actor_(), createdOn: prev ? prev.createdOn : nowISO_(),
      updatedBy: actor_(), updatedOn: nowISO_(),
    };
    MEM.doctors = doctors_().filter(d => String(d.id) !== String(did)).concat([row]); saveDoctors_(); emit_({ doctor: did });
    if (backendOnline()) { try { await backendApi('upsertDoctor', { row, actor: actor_() }); } catch { /* stays local; resync later */ } }
    return parse_(row);
  },
  deleteDoctor: async (id) => {
    MEM.doctors = doctors_().filter(d => String(d.id) !== String(id)); saveDoctors_(); emit_({ doctor: id });
    if (backendOnline()) { try { await backendApi('deleteDoctor', { id, actor: actor_() }); } catch { /* ignore */ } }
  },
  isOnline: () => backendOnline() && (typeof navigator === 'undefined' || navigator.onLine !== false),
  // True when the list is read live from the shared Google Sheet (edit there, not in-app).
  isLive: () => readLive_(),
};

export { doctorService };
