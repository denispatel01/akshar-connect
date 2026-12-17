import React, { useState, useEffect, useMemo } from 'react';
import { shortName } from '../utils/names';
import PageTitle from '../components/PageTitle';
import { createPortal } from 'react-dom';
import {
  PhoneCall, Phone, Users2, Users, ArrowLeft, Search, Filter, X, Check,
  CalendarCheck, ClipboardList, MessageSquare, UserRound, ChevronRight, ChevronDown, MapPin, Plus, Pencil, Trash2, Download,
  CalendarDays, Clock, Tag, Tags, Type, FileText, ListChecks, Bell, Send, Lock, Hourglass, CheckCircle2, XCircle, CircleHelp,
  PhoneMissed, PhoneOff, ShoppingBag, ThumbsDown, CircleDot, FileDown, FileSpreadsheet, UserPlus, Save, Info,
  StickyNote, SearchX, Loader2, Home, Megaphone,
} from 'lucide-react';
import { IconTile, DateBox } from '../components/Kit';
import { dataService } from '../services/dataService';
import AutoTextarea from '../components/AutoTextarea';
import { tagsByCategory, tagChipStyle, tagLabel } from '../services/tagCatalog';
import { hasAnyTag } from '../services/devoteeSchema';
import { devoteeMatches } from '../utils/search';
import { alertSuccess, alertError, confirmDialog } from '../utils/sweetAlert';
import { useReachFilter, ReachabilityPills } from '../context/ReachabilityFilter';
import { scopeDevotees, isScopedUser, karyakartaNameMatches } from '../utils/myDevotees';

// Default outcome options for a normal (attendance) event. Each event can now
// define its OWN set — e.g. a Ghari Seva drive uses order-focused outcomes.
const DEFAULT_OUTCOMES = ['Coming', 'Maybe', 'Not Coming', 'Call not received'];
// One-tap preset for a Ghari Seva follow-up drive.
const GHARI_OUTCOMES = ['Ghari order placed', 'Not interested', 'Did not receive a call', 'Unable to contact'];
const OUTCOME_PRESETS = [
  { label: 'Attendance (default)', outcomes: DEFAULT_OUTCOMES },
  { label: 'Ghari Seva', outcomes: GHARI_OUTCOMES },
];
const OUTCOME_STYLE = {
  'Coming': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  'Maybe': 'bg-amber-100 text-amber-700 border-amber-200',
  'Not Coming': 'bg-red-100 text-red-700 border-red-200',
  'Call not received': 'bg-slate-100 text-slate-600 border-slate-200',
  'Ghari order placed': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  'Not interested': 'bg-red-100 text-red-700 border-red-200',
  'Did not receive a call': 'bg-slate-100 text-slate-600 border-slate-200',
  'Unable to contact': 'bg-amber-100 text-amber-700 border-amber-200',
  '': 'bg-surface text-slate-500 border-border-light',
};
// Style for any outcome (custom ones fall back to a neutral chip).
const outcomeStyle = (o) => OUTCOME_STYLE[o] || (o ? 'bg-sky-100 text-sky-700 border-sky-200' : OUTCOME_STYLE['']);
// Icon for an outcome / summary chip (purely presentational).
const OUTCOME_ICON = {
  'Coming': CheckCircle2, 'Maybe': CircleHelp, 'Not Coming': XCircle, 'Call not received': PhoneMissed,
  'Ghari order placed': ShoppingBag, 'Not interested': ThumbsDown, 'Did not receive a call': PhoneMissed, 'Unable to contact': PhoneOff,
  'Devotees': Users, 'Contacted': PhoneCall, 'Pending': Hourglass,
};
const outcomeIcon = (o) => OUTCOME_ICON[o] || CircleDot;
// Events store outcomes as a pipe-joined string; parse to a clean array.
const parseOutcomes = (v) => {
  const arr = Array.isArray(v) ? v : String(v || '').split('|');
  const out = arr.map(s => String(s).trim()).filter(Boolean);
  return out.length ? out : DEFAULT_OUTCOMES;
};
// Display a karyakarta full name as first + last only (drop middle name(s)).
const firstLastName = (full) => {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  return parts.length <= 2 ? parts.join(' ') : `${parts[0]} ${parts[parts.length - 1]}`;
};
const AUDIENCE_CAP = 250;
const EVENT_TYPES = ['Sabha', 'Seva', 'Event', 'Padhramani', 'Samaiyo', 'Karyakarta Sabha/Shibir'];
const todayStr = () => new Date().toISOString().slice(0, 10);
const emptyEventForm = () => ({ title: '', date: todayStr(), time: '06:00 PM', venue: '', type: 'Sabha', description: '', tags: [], outcomes: [...DEFAULT_OUTCOMES], familyWise: false });
// Event tags are stored as a pipe-joined string on the backend; parse to an array.
const parseEventTags = (v) => Array.isArray(v) ? v : String(v || '').split('|').map(s => s.trim()).filter(Boolean);

// Defined at module scope so the roster doesn't remount on every keystroke/save.
function Tick({ on, onClick, icon: Icon, label }) {
  return (
    <button onClick={onClick} title={label}
      className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-all ${on ? 'border-primary bg-primary text-white' : 'border-border-light bg-surface text-slate-400 hover:border-primary'}`}>
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

// Compose + send a push reminder to the devotees currently listed, or to their
// karyakartas. Recipients are resolved to mobile numbers (the backend pushes to
// each number's registered devices). Devotees without a logged-in device simply
// don't receive it — the result tells you how many were reached.
function ReminderModal({ event, who, audience, karyakartaMobileFor, onClose }) {
  const recipients = useMemo(() => {
    const seen = new Set();
    const out = [];
    if (who === 'devotees') {
      audience.forEach(d => {
        const m = String(d.mobile || '').replace(/\D/g, '');
        if (!m || seen.has(m)) return; seen.add(m);
        out.push({ name: d.name, mobile: m });
      });
    } else {
      const names = new Set();
      audience.forEach(d => { const k = (d.followupKaryakarta || '').trim(); if (k) names.add(k); });
      [...names].sort().forEach(name => {
        const m = String(karyakartaMobileFor(name) || '').replace(/\D/g, '');
        if (!m || seen.has(m)) return; seen.add(m);
        out.push({ name: firstLastName(name), mobile: m });
      });
    }
    return out;
  }, [who, audience, karyakartaMobileFor]);

  const defaultBody = who === 'devotees'
    ? `Jai Swaminarayan 🙏 Reminder: ${event?.title || 'Sabha'} on ${event?.date || ''}${event?.time ? ' at ' + event.time : ''}${event?.venue ? ', ' + event.venue : ''}. Please do attend.`
    : `Jai Swaminarayan 🙏 Please complete your follow-up calls for ${event?.title || 'the sabha'} (${event?.date || ''}). Thank you for your seva.`;
  const [title, setTitle] = useState(`${event?.title || 'Event'} — reminder`);
  const [body, setBody] = useState(defaultBody);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!title.trim() || !body.trim()) { alertError('Message needed', 'Enter a title and message.'); return; }
    if (!recipients.length) { alertError('No recipients', `No ${who} with a mobile number in this list.`); return; }
    setBusy(true);
    try {
      const r = await dataService.sendFollowupReminder({ title: title.trim(), body: body.trim(), mobiles: recipients.map(x => x.mobile) });
      onClose();
      alertSuccess('Reminder sent', `Delivered to ${r.reached || 0} of ${recipients.length} ${who} (${r.sent || 0} device${r.sent === 1 ? '' : 's'}). People without the app installed aren't reached.`);
    } catch (e) { alertError('Could not send', e.message || 'Try again.'); }
    finally { setBusy(false); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-border-light px-4 py-3">
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-text-main"><IconTile icon={Bell} tone="orange" size="sm" /> Push reminder to {who}</h3>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-xl text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Type className="h-3 w-3" /> Title</label>
            <input value={title} onChange={e => setTitle(e.target.value)}
              className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><MessageSquare className="h-3 w-3" /> Message</label>
            <AutoTextarea value={body} onChange={e => setBody(e.target.value)} minRows={3}
              className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
          </div>
          <div className="rounded-xl border border-border-light bg-bg-base px-3 py-2">
            <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Users className="h-3 w-3" />{recipients.length} recipient{recipients.length === 1 ? '' : 's'}</p>
            <p className="mt-1 text-[12px] text-text-main/90 line-clamp-3">{recipients.map(r => r.name).join(', ') || 'None with a mobile number'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-border-light p-3">
          <button onClick={onClose} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-light py-2 text-[12.5px] font-semibold text-text-muted"><X className="h-3.5 w-3.5" /> Cancel</button>
          <button onClick={send} disabled={busy || !recipients.length}
            className="flex flex-[1.4] items-center justify-center gap-1.5 rounded-lg bg-[#FF862A] py-2 text-[12.5px] font-semibold text-white shadow-md active:scale-95 disabled:opacity-50">
            {busy ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Sending…</> : <><Send className="h-3.5 w-3.5" /> Send to {recipients.length}</>}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function FollowupsPage({ user, openEventId = null }) {
  const canManage = user?.role === 'Admin' || user?.role === 'Sevak';
  const { sel: reachSel, passesReach } = useReachFilter();
  const [showEventModal, setShowEventModal] = useState(false);
  const [eventForm, setEventForm] = useState(emptyEventForm());
  const [editingEventId, setEditingEventId] = useState(null); // null = creating
  const [events, setEvents] = useState([]);
  const [baseDevotees, setDevotees] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [eventMsg, setEventMsg] = useState(''); // transient success toast after create/edit
  const [highlightEventId, setHighlightEventId] = useState(null); // newly created event card to highlight
  const [fmap, setFmap] = useState({});           // devoteeId -> followup record (for selected event)
  // EXTERNAL entries (devoteeId 'EXT-…') are people tracked in this one drive only —
  // e.g. a Samaiyo guest or a child — who are deliberately NOT devotee records. They
  // join the roster as lightweight pseudo-devotees so every filter, count and export
  // treats them like anyone else.
  const devotees = useMemo(() => {
    const ext = Object.values(fmap)
      .filter(f => String(f?.devoteeId || '').startsWith('EXT-'))
      .map(f => ({
        id: f.devoteeId, name: f.extName || 'External entry', mobile: f.extMobile || '', whatsapp: f.extMobile || '',
        followupKaryakarta: f.extKaryakarta || '', type: 'Primary', tags: [], familyId: '', area: '', status: 'Active', external: true,
      }))
      // A Sevak sees only their own external entries (by karyakarta name).
      .filter(d => !isScopedUser(user) || karyakartaNameMatches(user, d.followupKaryakarta));
    // A Sevak's drive lists only the families they look after (utils/myDevotees).
    const mine = scopeDevotees(user, baseDevotees);
    return ext.length ? [...mine, ...ext] : mine;
  }, [baseDevotees, fmap, user]);
  const [extForm, setExtForm] = useState(null); // { name, mobile, karyakarta, outcome } while adding an external entry
  const [extErr, setExtErr] = useState('');
  const [search, setSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [showTagPanel, setShowTagPanel] = useState(false);
  const [viewFilter, setViewFilter] = useState('all'); // all | pending | contacted
  const [karyakarta, setKaryakarta] = useState('');
  const [sortBy, setSortBy] = useState(''); // '' = Name A–Z | joinedDesc | joinedAsc | areaAsc | areaDesc
  const [headsOnly, setHeadsOnly] = useState(false); // show only family heads (Primary members)
  const [collapsedAreas, setCollapsedAreas] = useState(new Set()); // area names collapsed in a family-wise drive
  const toggleArea = (area) => setCollapsedAreas(prev => { const n = new Set(prev); n.has(area) ? n.delete(area) : n.add(area); return n; });
  const [collapsedCards, setCollapsedCards] = useState(new Set()); // devotee/family cards collapsed to a one-line header
  const toggleCard = (id) => setCollapsedCards(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const [addPick, setAddPick] = useState(false); // manual "add a devotee to this drive" picker open?
  const [addQuery, setAddQuery] = useState('');
  // Area name (lowercased) -> assigned number from the Area Master, for area sorting.
  const areaNumMap = useMemo(() => {
    const m = {};
    (dataService.getAreas() || []).forEach(a => { if (a.name) m[String(a.name).trim().toLowerCase()] = a.number; });
    return m;
  }, []);
  // When set, the roster is filtered to devotees with this exact outcome — set by
  // tapping an outcome summary chip, so each count drills into its devotee list.
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [xlsxBusy, setXlsxBusy] = useState(false);
  // Layer 2 (seva drives only): within contacted, split by whether seva was
  // received. '' = both, 'received', 'notReceived'.
  const [sevaLayer, setSevaLayer] = useState('');
  const [reminder, setReminder] = useState(null); // { who:'devotees'|'karyakartas' } while composing
  // Which roster cards have their call/in-person/message log expanded. Collapsed by
  // default — a karyakarta opens it only when they actually want to log a contact.
  const [openLog, setOpenLog] = useState({});

  useEffect(() => {
    setEvents(dataService.getEvents());
    // Dedupe by id — a sync/merge can leave the same devotee record in the array
    // more than once, which otherwise renders the same person as multiple cards
    // and double-counts them in the summary. Keep the first occurrence of each id.
    const seen = new Set();
    setDevotees(dataService.getDevotees().filter(d => (seen.has(d.id) ? false : (seen.add(d.id), true))));
  }, []);

  // Opened from Home ("Start calling") with a specific drive — jump straight into it.
  const openedPreset = React.useRef(false);
  useEffect(() => {
    if (!openEventId || openedPreset.current || !events.length) return;
    const ev = events.find(e => e.id === openEventId);
    if (ev) { openedPreset.current = true; openEvent(ev); }
  }, [openEventId, events]); // eslint-disable-line react-hooks/exhaustive-deps

  // Distinct follow-up karyakarta names (for the "my devotees" filter).
  const karyakartaOptions = useMemo(() => {
    const set = new Set();
    devotees.forEach(d => { const k = (d.followupKaryakarta || '').trim(); if (k) set.add(k); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [devotees]);

  // Default the filter to the signed-in karyakarta when their name matches one.
  useEffect(() => {
    if (karyakarta || !user?.name || !karyakartaOptions.length) return;
    const mine = karyakartaOptions.find(k => k.toLowerCase() === user.name.trim().toLowerCase());
    if (mine) setKaryakarta(mine);
  }, [karyakartaOptions, user, karyakarta]);

  const openEvent = (ev) => {
    const list = dataService.getFollowupsForEvent(ev.id);
    const m = {}; list.forEach(f => { m[f.devoteeId] = f; });
    setFmap(m); setSelectedEvent(ev);
    // Pre-filter the drive to the event's audience tags, so a karyakarta only sees
    // the relevant devotees (e.g. an event tagged "Friday Sabha" shows only them).
    const evTags = parseEventTags(ev.tags);
    setSearch(''); setSelectedTags(evTags); setViewFilter('all'); setShowTagPanel(false);
    // A family-wise drive (e.g. Annakutt Seva) opens showing one card per family
    // head by default — the seva is logged per household, not per person. The user
    // can still turn the "Family heads" filter off to see every member.
    setHeadsOnly(!!ev.familyWise); setOutcomeFilter('');
  };

  const contacted = (f) => !!(f && (f.call || f.inPerson || f.message || f.outcome));

  const submitEvent = (e) => {
    e.preventDefault();
    if (!eventForm.title.trim()) return;
    const payload = {
      title: eventForm.title.trim(),
      date: eventForm.date,
      time: eventForm.time,
      venue: eventForm.venue,
      type: eventForm.type,
      description: eventForm.description || '',
      tags: parseEventTags(eventForm.tags).join('|'),
      outcomes: (eventForm.outcomes && eventForm.outcomes.length ? eventForm.outcomes : DEFAULT_OUTCOMES).join('|'),
      familyWise: !!eventForm.familyWise,
    };
    const isNew = !editingEventId;
    const saved = editingEventId ? dataService.updateSabha(editingEventId, payload) : dataService.addSabha(payload);
    setEvents(dataService.getEvents());
    setShowEventModal(false);
    setEventForm(emptyEventForm());
    setEditingEventId(null);
    // Centered SweetAlert success (#102), closes on OK.
    alertSuccess(isNew ? 'Event created' : 'Event updated', `"${payload.title}" was ${isNew ? 'created' : 'updated'} successfully.`);
    if (saved) {
      setHighlightEventId(saved.id);
      setTimeout(() => setHighlightEventId(null), 3500);
      setTimeout(() => {
        const el = document.getElementById(`event-card-${saved.id}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  };

  const openNewEvent = () => { setEditingEventId(null); setEventForm(emptyEventForm()); setShowEventModal(true); };
  const openEditEvent = (ev) => {
    setEditingEventId(ev.id);
    setEventForm({ title: ev.title || '', date: ev.date || todayStr(), time: ev.time || '', venue: ev.venue || '', type: ev.type || 'Sabha', description: ev.description || '', tags: parseEventTags(ev.tags), outcomes: parseOutcomes(ev.outcomes), familyWise: !!ev.familyWise });
    setShowEventModal(true);
  };
  const deleteEvent = async (ev) => {
    if (!(await confirmDialog({ title: 'Delete event?', text: `Delete event "${ev.title}"? This also removes its follow-up records. This cannot be undone.`, confirmText: 'Delete', danger: true }))) return;
    dataService.deleteSabha(ev.id);
    setEvents(dataService.getEvents());
  };

  const save = (devId, patch) => {
    const rec = dataService.saveFollowup(selectedEvent.id, devId, { ...(fmap[devId] || {}), ...patch });
    setFmap(prev => ({ ...prev, [devId]: rec }));
  };

  // Manually add a devotee to THIS drive even if they lack the event's tag — e.g.
  // someone who was given prasad but isn't tagged "Annakutt Seva". Marks a follow-up
  // record as manual so they always appear (and persist across reloads).
  const addExternal = () => {
    const name = (extForm?.name || '').trim();
    const mobile = String(extForm?.mobile || '').replace(/\D/g, '');
    if (!name) { setExtErr('Enter a name'); return; }
    if (mobile && mobile.length < 10) { setExtErr('Enter a 10-digit mobile number, or leave it blank'); return; }
    const rec = dataService.addExternalFollowup(selectedEvent.id, { name, mobile, karyakarta: (extForm.karyakarta || '').trim(), outcome: extForm.outcome || '' });
    setFmap(prev => ({ ...prev, [rec.devoteeId]: rec }));
    setExtForm(null); setExtErr('');
  };
  const removeExternal = async (d) => {
    if (!(await confirmDialog({ title: 'Remove entry?', text: `Remove "${d.name}" from this drive? This cannot be undone.`, confirmText: 'Remove', danger: true }))) return;
    dataService.deleteFollowup(selectedEvent.id, d.id);
    setFmap(prev => { const n = { ...prev }; delete n[d.id]; return n; });
  };

  const addToDrive = (devId) => {
    save(devId, { manual: true });
    setCollapsedCards(prev => { const n = new Set(prev); n.delete(devId); return n; });
    setAddPick(false); setAddQuery('');
  };

  // ── Family-aware follow-up ────────────────────────────────────────────────
  // A drive has separate male/female karyakartas, but a family often answers as a
  // unit (the head says "my whole family is coming"). So two things are needed:
  //  1) VISIBILITY — when one karyakarta opens a devotee, they can see that another
  //     already contacted someone in the same family, who, and what they said.
  //  2) BULK MARK — one tap applies an outcome to every family member, while each
  //     member's own outcome can still be overridden afterwards (partial: 2 coming,
  //     2 not is just two different per-member outcomes).
  const familyMembers = useMemo(() => {
    const m = new Map();
    devotees.forEach(d => {
      if (!d.familyId) return;
      if (!m.has(d.familyId)) m.set(d.familyId, []);
      m.get(d.familyId).push(d);
    });
    return m;
  }, [devotees]);

  // Apply one outcome to every member of the family at once.
  const applyToFamily = (d, outcome) => {
    const members = familyMembers.get(d.familyId) || [d];
    members.forEach(m => save(m.id, { outcome }));
  };

  // Tags the event was created with are LOCKED during follow-up — they define the
  // event's audience, so a sevak must not be able to remove them by mistake (#64).
  // They can still ADD extra filter tags to narrow the list further.
  const lockedEventTags = useMemo(() => parseEventTags(selectedEvent?.tags), [selectedEvent]);
  const toggleTag = (key) => {
    if (lockedEventTags.includes(key)) return; // locked — cannot remove/toggle off
    setSelectedTags(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  // For a prasad/seva drive the outcomes include a "Seva Received" one. "Seva
  // pending" = prasad was given (a positive, done-type outcome) but the seva has
  // not been received yet. The chip only appears when the event has such an outcome.
  const sevaReceivedOutcome = useMemo(
    () => parseOutcomes(selectedEvent?.outcomes).find(o => /seva\s*received|received\s*seva/i.test(o)) || '',
    [selectedEvent]);

  // Audience = devotees matching search + tag filter (+ pending filter)
  const audience = useMemo(() => {
    const q = search.trim().toLowerCase();
    const areaNum = (d) => {
      const n = areaNumMap[String(d.area || '').trim().toLowerCase()];
      return (n === undefined || n === '' || isNaN(parseInt(n, 10))) ? null : parseInt(n, 10);
    };
    return devotees.filter(d => {
      if (!passesReach(d)) return false; // app-wide Reachability pill filter
      // Manually-added devotees (given prasad / contacted though they lack the event
      // tag) are always part of the drive — they bypass the tag & family-head filters.
      const manual = !!fmap[d.id]?.manual;
      if (!manual) {
        if (headsOnly && d.type !== 'Primary') return false;
        if (selectedTags.length && !hasAnyTag(d, selectedTags)) return false;
      }
      if (q && !devoteeMatches(d, search)) return false;
      if (karyakarta && (d.followupKaryakarta || '').trim() !== karyakarta) return false;
      if (viewFilter === 'pending' && contacted(fmap[d.id])) return false;
      if (viewFilter === 'contacted' && !contacted(fmap[d.id])) return false;
      // Layer 2 — seva received / not received (both imply we contacted them).
      if (sevaLayer === 'received' && (fmap[d.id]?.outcome || '') !== sevaReceivedOutcome) return false;
      if (sevaLayer === 'notReceived' && !(contacted(fmap[d.id]) && (fmap[d.id]?.outcome || '') !== sevaReceivedOutcome)) return false;
      if (outcomeFilter && (fmap[d.id]?.outcome || '') !== outcomeFilter) return false;
      return true;
    }).sort((a, b) => {
      if (sortBy === 'joinedDesc') return String(b.dateOfJoining || '').localeCompare(String(a.dateOfJoining || ''));
      if (sortBy === 'joinedAsc') return String(a.dateOfJoining || '').localeCompare(String(b.dateOfJoining || ''));
      if (sortBy === 'areaAsc' || sortBy === 'areaDesc') {
        const na = areaNum(a), nb = areaNum(b);
        if (na === null && nb === null) return String(a.area || '').localeCompare(String(b.area || ''));
        if (na === null) return 1;   // unnumbered areas last
        if (nb === null) return -1;
        return sortBy === 'areaAsc' ? na - nb : nb - na;
      }
      return String(a.name || '').localeCompare(String(b.name || '')); // A→Z
    });
  }, [devotees, search, selectedTags, viewFilter, fmap, karyakarta, outcomeFilter, sortBy, headsOnly, areaNumMap, sevaReceivedOutcome, sevaLayer, reachSel]);

  // Name → mobile for karyakartas (so a reminder can reach the karyakartas, not
  // only the devotees). Matches the assigned/default karyakarta name to a devotee
  // record; exact match, then unique first+last-words match.
  const karyakartaMobileFor = useMemo(() => {
    const exact = new Map();
    devotees.forEach(d => { if (d.name && d.mobile) exact.set(d.name.trim().toLowerCase(), d.mobile); });
    return (name) => {
      const q = String(name || '').trim().toLowerCase();
      if (!q) return '';
      if (exact.has(q)) return exact.get(q);
      const words = q.split(/\s+/).filter(Boolean);
      const hits = devotees.filter(d => d.mobile && d.name && (() => {
        const nw = String(d.name).toLowerCase().split(/\s+/).filter(Boolean);
        return words.every(w => nw.includes(w));
      })());
      return hits.length === 1 ? hits[0].mobile : '';
    };
  }, [devotees]);

  // Summary over the current (search + tag) audience, ignoring the pendingOnly view filter
  const summary = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = devotees.filter(d => {
      const manual = !!fmap[d.id]?.manual;
      if (!manual) {
        if (headsOnly && d.type !== 'Primary') return false;
        if (selectedTags.length && !hasAnyTag(d, selectedTags)) return false;
      }
      if (q && !devoteeMatches(d, search)) return false;
      if (karyakarta && (d.followupKaryakarta || '').trim() !== karyakarta) return false;
      return true;
    });
    const s = { total: base.length, contacted: 0, pending: 0, sevaReceived: 0, sevaNotReceived: 0, byOutcome: {} };
    base.forEach(d => {
      const f = fmap[d.id];
      const isContacted = contacted(f);
      if (isContacted) s.contacted++; else s.pending++;
      if (sevaReceivedOutcome) {
        if ((f?.outcome || '') === sevaReceivedOutcome) s.sevaReceived++;
        else if (isContacted) s.sevaNotReceived++;
      }
      if (f?.outcome) s.byOutcome[f.outcome] = (s.byOutcome[f.outcome] || 0) + 1;
    });
    return s;
  }, [devotees, search, selectedTags, fmap, karyakarta, headsOnly, sevaReceivedOutcome]);

  // This event's own outcome options (Ghari Seva drives differ from attendance).
  const eventOutcomes = useMemo(() => parseOutcomes(selectedEvent?.outcomes), [selectedEvent]);

  const telLink = (d) => {
    const num = String(d.mobile || d.whatsapp || '').replace(/\D/g, '');
    if (!num) return null;
    return `tel:${num.length === 10 ? '+91' + num : (num.startsWith('91') ? '+' + num : num)}`;
  };

  const waLink = (d) => {
    const num = String(d.whatsapp || d.mobile || '').replace(/\D/g, '');
    const to = num.length === 10 ? '91' + num : num;
    const txt = encodeURIComponent(`Jai Swaminarayan ${d.firstName || d.name || ''}, aavtaa ${selectedEvent?.title || 'sabha'} (${selectedEvent?.date || ''}) ma jarur padharjo. 🙏`);
    return `https://wa.me/${to}?text=${txt}`;
  };

  // ---------------- EVENT LIST VIEW ----------------
  // Transient success toast shown after creating / editing an event (#63).
  const eventToast = eventMsg ? (
    <div className="fixed left-1/2 top-4 z-[70] -translate-x-1/2 flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-xl animate-[fadeIn_0.2s_ease-out]">
      <CheckCircle2 className="h-4 w-4" />{eventMsg}
    </div>
  ) : null;

  if (!selectedEvent) {
    return (
      <>
      {eventToast}
      <div className="w-full mx-auto max-w-[1600px] px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <PageTitle emoji={<PhoneCall className="h-[18px] w-[18px] text-[#C2620F] dark:text-orange-300" />} title="Event Follow-ups" sub={<>Pick an event to run a follow-up drive — call, meet, or message devotees and track who is coming.</>} />
          {canManage && (
            <button
              onClick={openNewEvent}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-[12.5px] font-medium text-white transition-all hover:bg-primary-hover active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" /> New Event
            </button>
          )}
        </div>

        {events.length === 0 && (
          <div className="rounded-xl border border-dashed border-[#CBD8E6] bg-surface p-10 text-center dark:border-border-light">
            <IconTile icon={CalendarCheck} tone="orange" size="lg" className="mx-auto" />
            <p className="mt-2 text-[13px] font-semibold text-text-main">No events yet</p>
            <p className="text-[11.5px] text-text-muted">Use “+ New Event” to create a Sabha — it becomes an event here.</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...events].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map(ev => {
            const done = dataService.getFollowupsForEvent(ev.id).filter(contacted).length;
            return (
              <div key={ev.id} id={`event-card-${ev.id}`}
                className={`rounded-xl border bg-surface p-3 transition-all hover:border-primary ${highlightEventId === ev.id ? 'border-primary ring-4 ring-primary/30 animate-[fadeIn_0.3s_ease-out]' : 'border-border-light'}`}>
                <div className="flex items-start gap-2.5">
                  <DateBox date={ev.date} />
                  <button onClick={() => openEvent(ev)} className="min-w-0 flex-1 text-left">
                    <h3 className="break-words text-[13px] font-semibold leading-snug text-text-main">{ev.title}</h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-muted">
                      {ev.time && <span className="inline-flex items-center gap-0.5"><Clock className="h-3 w-3" />{ev.time}</span>}
                      {ev.venue && <span className="inline-flex min-w-0 items-center gap-0.5"><MapPin className="h-3 w-3 shrink-0" /><span className="break-words">{ev.venue}</span></span>}
                    </p>
                  </button>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#EAF0F7] px-2 py-0.5 text-[10.5px] font-semibold text-[#1F3A5F] dark:bg-sky-500/15 dark:text-sky-300"><Tag className="h-3 w-3" />{ev.type || 'Sabha'}</span>
                    {canManage && (
                      <div className="flex items-center">
                        <button onClick={() => openEditEvent(ev)} title="Edit event"
                          className="grid h-6 w-6 place-items-center rounded-md text-text-muted hover:bg-bg-base hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => deleteEvent(ev)} title="Delete event"
                          className="grid h-6 w-6 place-items-center rounded-md text-text-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                  </div>
                </div>
                <button onClick={() => openEvent(ev)} className="mt-2.5 flex w-full items-center justify-between border-t border-border-light pt-2 text-left">
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-text-muted"><PhoneCall className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /><span className="font-semibold text-text-main">{done}</span> contacted</span>
                  <span className="flex items-center gap-1 text-[11.5px] font-semibold text-[#FF862A]"><ClipboardList className="h-3.5 w-3.5" /> Open drive <ChevronRight className="h-3.5 w-3.5" /></span>
                </button>
              </div>
            );
          })}
        </div>

        {showEventModal && createPortal(
          <div className="fixed inset-0 z-[60] bg-bg-base flex flex-col"
            style={{ paddingTop:'env(safe-area-inset-top)', paddingBottom:'env(safe-area-inset-bottom)', paddingLeft:'env(safe-area-inset-left)', paddingRight:'env(safe-area-inset-right)' }}
            onTouchStart={(e)=>e.stopPropagation()} onTouchEnd={(e)=>e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border-light bg-surface px-4 sm:px-6 py-4 shrink-0">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-text-main"><IconTile icon={editingEventId ? Pencil : Plus} tone="orange" size="sm" />{editingEventId ? 'Edit Event' : 'New Event'}</h2>
              <button onClick={() => { setShowEventModal(false); setEditingEventId(null); }}
                className="grid h-9 w-9 place-items-center rounded-full text-text-muted hover:bg-bg-base hover:text-text-main">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={submitEvent} className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="mx-auto w-full max-w-2xl p-4 sm:p-6 space-y-3">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Type className="h-3 w-3" /> Title *</label>
                  <input required value={eventForm.title} onChange={e => setEventForm(f => ({ ...f, title: e.target.value }))}
                    placeholder="e.g. Weekly Satsang Sabha"
                    className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><CalendarDays className="h-3 w-3" /> Date</label>
                    <input type="date" value={eventForm.date} onChange={e => setEventForm(f => ({ ...f, date: e.target.value }))}
                      className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
                  </div>
                  <div>
                    <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Clock className="h-3 w-3" /> Time</label>
                    <input value={eventForm.time} onChange={e => setEventForm(f => ({ ...f, time: e.target.value }))}
                      placeholder="06:00 PM"
                      className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><MapPin className="h-3 w-3" /> Venue</label>
                  <input value={eventForm.venue} onChange={e => setEventForm(f => ({ ...f, venue: e.target.value }))}
                    placeholder="e.g. Mandir Hall"
                    className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Tag className="h-3 w-3" /> Type</label>
                  <select value={eventForm.type} onChange={e => setEventForm(f => ({ ...f, type: e.target.value }))}
                    className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary">
                    {EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                {/* Family-wise drives (e.g. Annakutt Seva) are tracked per household,
                    so the drive opens showing one card per family head. */}
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border-light bg-surface px-4 py-3">
                  <input type="checkbox" checked={!!eventForm.familyWise}
                    onChange={e => setEventForm(f => ({ ...f, familyWise: e.target.checked }))}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#FF862A]" />
                  <span>
                    <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-text-main"><Home className="h-3.5 w-3.5 text-primary" /> Family-wise drive</span>
                    <span className="block text-[11px] text-text-muted">The seva is logged per household (e.g. Annakutt Seva). The drive opens showing only family heads — set each family's outcome once. Karyakartas can still turn this off.</span>
                  </span>
                </label>
                {/* Follow-up outcome options — editable per event. A Ghari Seva drive
                    needs order-focused outcomes, not "Coming / Not coming". */}
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><ListChecks className="h-3 w-3" /> Follow-up outcome options</label>
                  <p className="mb-1.5 text-[10px] font-semibold text-text-muted">These are the choices a karyakarta can pick when they follow up each devotee. Add, rename or remove them for this event.</p>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {OUTCOME_PRESETS.map(p => (
                      <button type="button" key={p.label} onClick={() => setEventForm(f => ({ ...f, outcomes: [...p.outcomes] }))}
                        className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/5 px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10">
                        <ListChecks className="h-3 w-3" /> Use “{p.label}” set
                      </button>
                    ))}
                  </div>
                  <div className="rounded-xl border border-border-light p-2 space-y-1.5">
                    {eventForm.outcomes.map((o, i) => (
                      <div key={i} className="flex items-center gap-2">
                        {React.createElement(outcomeIcon(o), { className: 'h-3.5 w-3.5 shrink-0 text-text-muted' })}
                        <input value={o}
                          onChange={e => setEventForm(f => { const n = [...f.outcomes]; n[i] = e.target.value; return { ...f, outcomes: n }; })}
                          placeholder={`Option ${i + 1}`}
                          className="flex-1 rounded-lg border border-border-light bg-surface px-3 py-1.5 text-[12.5px] text-text-main outline-none focus:border-primary" />
                        <button type="button" onClick={() => setEventForm(f => ({ ...f, outcomes: f.outcomes.filter((_, j) => j !== i) }))}
                          title="Remove option" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-text-muted hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    ))}
                    <button type="button" onClick={() => setEventForm(f => ({ ...f, outcomes: [...f.outcomes, ''] }))}
                      className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] font-semibold text-primary hover:bg-primary/5"><Plus className="h-3.5 w-3.5" /> Add option</button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><FileText className="h-3 w-3" /> Description <span className="normal-case text-slate-400">(optional)</span></label>
                  <AutoTextarea value={eventForm.description} onChange={e => setEventForm(f => ({ ...f, description: e.target.value }))}
                    minRows={2} placeholder="Notes about this event…"
                    className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><Tags className="h-3 w-3" /> Devotee tags <span className="normal-case text-slate-400">(optional)</span></label>
                  <p className="mb-1.5 text-[10px] font-semibold text-text-muted">The drive will show only devotees who have ANY selected tag — so karyakartas skip irrelevant records.</p>
                  <div className="rounded-xl border border-border-light p-2 space-y-2">
                    {tagsByCategory().map(({ category, tags }) => (
                      <div key={category.key}>
                        <p className="mb-1 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-wide text-text-muted"><Tags className="h-2.5 w-2.5" />{category.label}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {tags.map(t => {
                            const on = eventForm.tags.includes(t.key);
                            return (
                              <button type="button" key={t.key}
                                onClick={() => setEventForm(f => ({ ...f, tags: on ? f.tags.filter(k => k !== t.key) : [...f.tags, t.key] }))}
                                style={on ? tagChipStyle(t.key) : undefined}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${on ? '' : 'border border-border-light text-text-muted'}`}>
                                {on ? <Check className="h-3 w-3" /> : <Tag className="h-3 w-3" />}{t.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                </div>
              </div>
              <div className="shrink-0 border-t border-border-light bg-surface px-4 sm:px-6 py-3 flex items-center justify-end gap-2">
                <button type="button" onClick={() => { setShowEventModal(false); setEditingEventId(null); }}
                  className="flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-4 py-2 text-[12.5px] font-semibold text-text-muted hover:text-text-main">
                  <X className="h-3.5 w-3.5" /> Cancel
                </button>
                <button type="submit"
                  className="flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-[12.5px] font-semibold text-white shadow-md hover:bg-[#00264a] active:scale-95">
                  {editingEventId ? <Save className="h-3.5 w-3.5" /> : <CalendarCheck className="h-3.5 w-3.5" />}{editingEventId ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        , document.body)}
      </div>
      </>
    );
  }

  // ---------------- FOLLOW-UP BOARD VIEW ----------------
  // Positive-sounding outcomes (coming / order placed) show green, clearly-negative
  // ones red, the rest neutral — so the chip row reads at a glance for any outcome set.
  const outcomeChipCls = (o) => /coming|placed|yes|done|interested(?<!not interested)/i.test(o) && !/not /i.test(o)
    ? 'text-emerald-600' : /not |unable|no\b|refus/i.test(o) ? 'text-red-600' : 'text-amber-600';
  // Each chip is a filter: tapping it shows exactly those devotees in the roster
  // below (so a count is never a dead end — you can see WHO is coming, etc.).
  const applyChip = (fn) => { fn(); try { requestAnimationFrame(() => window.scrollTo({ top: 400, behavior: 'smooth' })); } catch { /* ignore */ } };

  // A short label for whatever filter is active — used in the PDF/Excel header.
  const activeFilterLabel = (() => {
    if (outcomeFilter) return outcomeFilter;
    const parts = [];
    if (viewFilter === 'pending') parts.push('Not contacted');
    else if (viewFilter === 'contacted') parts.push('Contacted');
    if (sevaLayer === 'received') parts.push('Seva received');
    else if (sevaLayer === 'notReceived') parts.push('Contacted · seva not received');
    return parts.length ? parts.join(' · ') : 'All';
  })();

  // Export the currently-listed devotees (respects every active filter) to a PDF
  // with Name, Mobile and Address — so the pending-seva list can be printed or
  // shared. Same jsPDF + autoTable pattern as the Devotee Directory export.
  const exportListPdf = async () => {
    if (pdfBusy) return;
    if (!audience.length) { alertError('Nothing to export', 'No devotees match the current filter.'); return; }
    setPdfBusy(true);
    try {
      let jsPDF, autoTableMod;
      try { [{ jsPDF }, autoTableMod] = await Promise.all([import('jspdf'), import('jspdf-autotable')]); }
      catch {
        try { if (!sessionStorage.getItem('ac-pdf-reloaded')) { sessionStorage.setItem('ac-pdf-reloaded', '1'); location.reload(); } } catch { /* ignore */ }
        throw new Error('The app was updated in the background. Reloading — please tap export again.');
      }
      const autoTable = autoTableMod.default || autoTableMod.autoTable;
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      const NAVY = [0, 49, 88];
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();

      doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
      doc.text(selectedEvent.title || 'Seva', 40, 44);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90, 100, 115);
      doc.text('Adajan Satsang Mandal · Swaminarayan Hariprabodham Foundation, Adajan, Surat', 40, 58);
      doc.text(`Printed: ${dateStr}  ·  Jai Swaminarayan`, pageW - 40, 44, { align: 'right' });
      doc.setTextColor(60, 70, 85); doc.setFontSize(9);
      doc.text(`Filter: ${activeFilterLabel}     Total: ${audience.length}`, 40, 74);

      const mob = (d) => String(d.mobile || d.whatsapp || '').replace(/\D/g, '');
      const body = audience.map((d, i) => [
        i + 1,
        d.name || '',
        mob(d) || '—',
        [d.address, d.area].filter(Boolean).join(', ') || '—',
      ]);
      autoTable(doc, {
        startY: 84,
        head: [['#', 'Name', 'Mobile', 'Address']],
        body,
        styles: { fontSize: 9, cellPadding: 4, overflow: 'linebreak', valign: 'top' },
        headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [244, 247, 251] },
        columnStyles: {
          0: { cellWidth: 24, halign: 'right' },
          1: { cellWidth: 150, textColor: NAVY, fontStyle: 'bold' },
          2: { cellWidth: 80 },
          3: { cellWidth: 'auto' },
        },
        margin: { left: 40, right: 40 },
        didDrawPage: () => {
          const h = doc.internal.pageSize.getHeight();
          doc.setFontSize(7.5); doc.setTextColor(150, 160, 175); doc.setFont('helvetica', 'normal');
          doc.text('Akshar Connect · akshar-connect.web.app', 40, h - 18);
          doc.text('Confidential — for internal satsang use only', pageW - 40, h - 18, { align: 'right' });
        },
      });
      const slug = String(selectedEvent.title || 'seva').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '').slice(0, 40);
      doc.save(`${slug}_${now.toISOString().slice(0, 10)}.pdf`);
    } catch (e) {
      alertError('Could not create PDF', e?.message || 'Please try again.');
    } finally {
      setPdfBusy(false);
    }
  };

  // Excel export of the same currently-listed devotees (Name, Mobile, Address),
  // respecting every active filter.
  const exportListExcel = async () => {
    if (xlsxBusy) return;
    if (!audience.length) { alertError('Nothing to export', 'No devotees match the current filter.'); return; }
    setXlsxBusy(true);
    try {
      const XLSX = await import('xlsx');
      const mob = (d) => String(d.mobile || d.whatsapp || '').replace(/\D/g, '');
      const fmtDate = (iso) => { const dt = new Date(iso); return isNaN(dt.getTime()) ? '' : dt.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
      const sevaStatus = (f) => {
        if (!sevaReceivedOutcome) return '';
        if ((f?.outcome || '') === sevaReceivedOutcome) return 'Received';
        return contacted(f) ? 'Not received' : '';
      };
      const header = ['#', 'Name', 'Mobile', 'Address', 'Area', 'Karyakarta', 'Contact status', 'Outcome', 'Seva', 'Remark', 'Contacted on'];
      const aoa = [
        [selectedEvent.title || 'Seva'],
        [`Filter: ${activeFilterLabel}`, `Total: ${audience.length}`],
        [],
        header,
        ...audience.map((d, i) => {
          const f = fmap[d.id] || {};
          return [
            i + 1,
            d.name || '',
            mob(d) || '',
            d.address || '',
            d.area || '',
            f.assignedTo || d.followupKaryakarta || '',
            contacted(f) ? 'Contacted' : 'Pending',
            f.outcome || '',
            sevaStatus(f),
            f.remark || '',
            fmtDate(f.contactedOn),
          ];
        }),
      ];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [{ wch: 4 }, { wch: 28 }, { wch: 14 }, { wch: 40 }, { wch: 18 }, { wch: 22 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 30 }, { wch: 20 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Devotees');
      const slug = String(selectedEvent.title || 'seva').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '').slice(0, 40);
      XLSX.writeFile(wb, `${slug}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) {
      alertError('Could not create Excel', e?.message || 'Please try again.');
    } finally {
      setXlsxBusy(false);
    }
  };
  const chips = [
    { label: 'Devotees', value: summary.total, cls: 'text-text-main',
      active: !outcomeFilter && viewFilter === 'all', apply: () => { setOutcomeFilter(''); setViewFilter('all'); } },
    { label: 'Contacted', value: summary.contacted, cls: 'text-sky-600',
      active: !outcomeFilter && viewFilter === 'contacted', apply: () => { setOutcomeFilter(''); setViewFilter('contacted'); } },
    ...eventOutcomes.map(o => ({ label: o, value: summary.byOutcome[o] || 0, cls: outcomeChipCls(o),
      active: outcomeFilter === o, apply: () => { setOutcomeFilter(o); setViewFilter('all'); } })),
    { label: 'Pending', value: summary.pending, cls: 'text-slate-500',
      active: !outcomeFilter && viewFilter === 'pending', apply: () => { setOutcomeFilter(''); setViewFilter('pending'); } },
  ];

  return (
    <>
    {eventToast}
    <div className="w-full max-w-none px-4 py-6 sm:px-6 space-y-5">
      <button onClick={() => setSelectedEvent(null)} className="flex items-center gap-1.5 text-[12px] font-semibold text-text-main hover:text-[#FF862A]">
        <ArrowLeft className="h-3.5 w-3.5" /> All events
      </button>

      <div className="flex items-start gap-3">
        <DateBox date={selectedEvent.date} className="h-11 w-11" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="inline-flex w-fit items-center gap-1 rounded-md bg-[#EAF0F7] px-2 py-0.5 text-[10.5px] font-semibold text-[#1F3A5F] dark:bg-sky-500/15 dark:text-sky-300"><Tag className="h-3 w-3" />{selectedEvent.type || 'Sabha'}</span>
          <h1 className="break-words text-[16px] font-semibold leading-snug text-text-main sm:text-[17px]">{selectedEvent.title}</h1>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 break-words text-[11.5px] text-text-muted">
            {selectedEvent.date && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" />{selectedEvent.date}</span>}
            {selectedEvent.time && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{selectedEvent.time}</span>}
            {selectedEvent.venue && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{selectedEvent.venue}</span>}
          </p>
        </div>
      </div>

      {/* Summary chips — tap one to list those devotees below. */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {chips.map(c => (
          <button key={c.label} onClick={() => applyChip(c.apply)}
            className={`rounded-xl border px-2.5 py-2 text-left transition-all active:scale-95 ${c.active ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border-light bg-surface hover:border-primary/40'}`}>
            <p className="flex items-center gap-1 truncate text-[10.5px] text-text-muted">{React.createElement(outcomeIcon(c.label), { className: `h-3 w-3 shrink-0 ${c.cls}` })}<span className="truncate">{c.label}</span></p>
            <p className={`text-[17px] font-semibold leading-tight ${c.cls}`}>{c.value}</p>
          </button>
        ))}
      </div>

      {/* Reminder bar — send a push to the devotees currently listed, or to their
          karyakartas, nudging them about this event. Staff only. */}
      {canManage && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border-light bg-surface px-3 py-2.5">
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-text-muted">
            <Megaphone className="h-3.5 w-3.5" /> Send push reminder{outcomeFilter ? ` · ${outcomeFilter}` : viewFilter === 'sevaPending' ? ' · seva pending' : viewFilter !== 'all' ? ` · ${viewFilter}` : ''}:
          </span>
          <button onClick={() => setReminder({ who: 'devotees' })}
            className="flex items-center gap-1.5 rounded-lg bg-[#FF862A] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-primary-hover active:scale-95">
            <PhoneCall className="h-3.5 w-3.5" /> To devotees ({audience.length})
          </button>
          <button onClick={() => setReminder({ who: 'karyakartas' })}
            className="flex items-center gap-1.5 rounded-lg border border-primary bg-primary/5 px-3 py-1.5 text-[11.5px] font-semibold text-primary hover:bg-primary/10 active:scale-95">
            <Users className="h-3.5 w-3.5" /> To karyakartas
          </button>
        </div>
      )}
      {reminder && (
        <ReminderModal
          event={selectedEvent}
          who={reminder.who}
          audience={audience}
          karyakartaMobileFor={karyakartaMobileFor}
          onClose={() => setReminder(null)}
        />
      )}

      {/* Controls */}
      <div className="space-y-3">
        <ReachabilityPills />
        {/* Karyakarta filter — pills (single-select), horizontally scrollable */}
        {karyakartaOptions.length > 0 && (
          <div className="flex items-center gap-1.5">
            <span className="mr-0.5 inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><UserRound className="h-3 w-3" />K.K.</span>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button type="button" onClick={() => setKaryakarta('')}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-semibold border transition-all ${!karyakarta ? 'bg-primary text-white border-primary shadow-sm' : 'bg-surface text-text-muted border-border-light hover:border-primary/50 hover:text-text-main'}`}>
                <Users className="h-3 w-3" /> All
              </button>
              {karyakartaOptions.map(k => {
                const on = karyakarta === k;
                return (
                  <button key={k} type="button"
                    onClick={() => setKaryakarta(on ? '' : k)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-medium border transition-all whitespace-nowrap ${on ? 'bg-primary text-white border-primary shadow-sm' : 'bg-surface text-text-muted border-border-light hover:border-primary/50 hover:text-text-main'}`}>
                    <UserRound className="h-3 w-3" />{firstLastName(k)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-muted" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, DOB or mobile…"
              className="w-full rounded-xl border border-border-light bg-surface pl-10 pr-10 py-2.5 text-[12.5px] text-text-main outline-none focus:border-primary" />
            {search && (
              <button type="button" onClick={() => setSearch('')} title="Clear search"
                className="absolute right-2.5 top-2 grid h-7 w-7 place-items-center rounded-full text-text-muted hover:bg-bg-base hover:text-text-main">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2">
            <select value={sortBy} onChange={e => setSortBy(e.target.value)} title="Sort"
              className={`col-span-2 sm:col-auto w-full sm:w-auto min-w-0 truncate rounded-lg border px-3 py-2 text-[12.5px] font-semibold outline-none ${sortBy ? 'border-primary bg-[#EAF0F7] text-text-main dark:bg-sky-500/15' : 'border-border-light bg-surface text-text-muted'}`}>
              <option value="">Sort: Name (A–Z)</option>
              <option value="joinedDesc">Recently joined</option>
              <option value="joinedAsc">Oldest joined</option>
              <option value="areaAsc">Area (1 → last)</option>
              <option value="areaDesc">Area (last → 1)</option>
            </select>
            <button onClick={() => setHeadsOnly(v => !v)}
              title="Show only family heads (primary members)"
              className={`col-span-2 sm:col-auto w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-[12.5px] font-semibold ${headsOnly ? 'border-primary bg-primary text-white' : 'border-border-light bg-surface text-text-muted'}`}>
              <Home className="h-3.5 w-3.5" /> Family heads
            </button>
            <button onClick={() => setShowTagPanel(v => !v)}
              className={`col-span-2 sm:col-auto w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-[12.5px] font-semibold ${selectedTags.length ? 'border-primary bg-[#EAF0F7] text-text-main dark:bg-sky-500/15' : 'border-border-light bg-surface text-text-muted'}`}>
              <Filter className="h-3.5 w-3.5" /> Tags{selectedTags.length ? ` (${selectedTags.length})` : ''}
            </button>
            {/* Segmented filter takes its own full-width row on mobile with equal-width
                buttons so "Contacted" never clips off the screen edge. */}
            {/* Layer 1 — contact status */}
            <div className="col-span-2 sm:col-auto flex w-full sm:w-auto overflow-hidden rounded-lg border border-border-light">
              {[['all', 'All'], ['pending', 'Pending'], ['contacted', 'Contacted']].map(([v, label]) => (
                <button key={v} onClick={() => setViewFilter(v)}
                  className={`flex flex-1 items-center justify-center gap-1 sm:flex-none px-2.5 sm:px-3.5 py-2 text-[12.5px] font-semibold transition-colors ${viewFilter === v ? (v === 'contacted' ? 'bg-emerald-500 text-white' : v === 'pending' ? 'bg-[#FF862A] text-white' : 'bg-primary text-white') : 'bg-surface text-text-muted'}`}>
                  {v === 'all' ? <Users className="h-3.5 w-3.5" /> : v === 'pending' ? <Hourglass className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}{label}
                </button>
              ))}
            </div>
            {/* Layer 2 — seva received / not received (seva drives only) */}
            {sevaReceivedOutcome && (
              <div className="col-span-2 sm:col-auto flex w-full sm:w-auto overflow-hidden rounded-lg border border-border-light">
                {[['', 'Seva: All'], ['received', `Received (${summary.sevaReceived})`], ['notReceived', `Not received (${summary.sevaNotReceived})`]].map(([v, label]) => (
                  <button key={v || 'all'} onClick={() => setSevaLayer(v)}
                    className={`flex flex-1 items-center justify-center gap-1 sm:flex-none px-2.5 sm:px-3.5 py-2 text-[11.5px] sm:text-[12.5px] font-semibold transition-colors ${sevaLayer === v ? (v === 'received' ? 'bg-emerald-600 text-white' : v === 'notReceived' ? 'bg-orange-500 text-white' : 'bg-primary text-white') : 'bg-surface text-text-muted'}`}>
                    {v === 'received' ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : v === 'notReceived' ? <XCircle className="h-3.5 w-3.5 shrink-0" /> : <ShoppingBag className="h-3.5 w-3.5 shrink-0" />}{label}
                  </button>
                ))}
              </div>
            )}
            <button onClick={exportListPdf} disabled={pdfBusy}
              title="Download the listed devotees (name, mobile, address) as PDF"
              className="col-span-1 sm:col-auto w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-lg border border-rose-500 bg-rose-500 px-3.5 py-2 text-[12.5px] font-semibold text-white active:scale-95 disabled:opacity-60">
              <FileDown className="h-3.5 w-3.5" /> {pdfBusy ? '…' : 'PDF'}
            </button>
            <button onClick={exportListExcel} disabled={xlsxBusy}
              title="Download the listed devotees (name, mobile, address) as Excel"
              className="col-span-1 sm:col-auto w-full sm:w-auto flex items-center justify-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-600 px-3.5 py-2 text-[12.5px] font-semibold text-white active:scale-95 disabled:opacity-60">
              <FileSpreadsheet className="h-3.5 w-3.5" /> {xlsxBusy ? '…' : 'Excel'}
            </button>
          </div>
        </div>

        {showTagPanel && (
          <div className="rounded-xl border border-border-light bg-surface p-4 space-y-3 max-h-[40vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1 text-[12px] font-semibold text-text-main"><Tags className="h-3.5 w-3.5 text-primary" /> Filter devotees by tag — showing devotees with ANY selected tag</p>
              {selectedTags.some(k => !lockedEventTags.includes(k)) && (
                <button onClick={() => setSelectedTags(prev => prev.filter(k => lockedEventTags.includes(k)))} className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#FF862A]"><X className="h-3 w-3" />Clear</button>
              )}
            </div>
            {lockedEventTags.length > 0 && (
              <p className="flex items-center gap-1.5 rounded-xl bg-[#EAF0F7] px-3 py-2 text-[11px] font-medium text-[#1F3A5F] dark:bg-sky-500/15 dark:text-sky-300">
                <Lock className="h-3.5 w-3.5 shrink-0" /> This event's tags are fixed and cannot be removed during follow-up. You can add more tags to narrow the list.
              </p>
            )}
            {tagsByCategory().map(({ category, tags }) => (
              <div key={category.key}>
                <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-text-muted"><Tags className="h-2.5 w-2.5" />{category.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {tags.map(t => {
                    const on = selectedTags.includes(t.key);
                    const locked = lockedEventTags.includes(t.key);
                    return (
                      <button key={t.key} onClick={() => toggleTag(t.key)} disabled={locked}
                        title={locked ? "Fixed by this event — can't be removed" : undefined}
                        style={on ? tagChipStyle(t.key) : undefined}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${on ? '' : 'border border-border-light text-text-muted'} ${locked ? 'cursor-not-allowed ring-1 ring-[#1F3A5F]/30' : ''}`}>
                        {locked ? <Lock className="h-3 w-3" /> : on ? <Check className="h-3 w-3" /> : <Tag className="h-3 w-3" />}{t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Result count — devotees AND distinct families, since a drive is usually
          thought of per family (one head often answers for the whole household). */}
      {(() => {
        const famOf = (d) => d.familyId || `solo:${d.id}`;
        const shownFam = new Set(audience.map(famOf)).size;
        const totalFam = new Set(devotees.map(famOf)).size;
        return (
          <p className="flex flex-wrap items-center gap-1 text-[12px] font-medium text-text-muted">
            <Users className="h-3.5 w-3.5" /> Showing <span className="text-text-main">{audience.length}</span> of {devotees.length} devotees
            {' · '}<Home className="h-3.5 w-3.5" /><span className="text-text-main">{shownFam}</span> of {totalFam} families
          </p>
        );
      })()}

      {/* Manually add a devotee who isn't in this drive (e.g. given prasad but not
          tagged). One tap opens a searchable picker. */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button onClick={() => { setAddPick(true); setAddQuery(''); }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-primary/50 bg-primary/5 px-4 py-2 text-[12.5px] font-semibold text-primary hover:bg-primary/10 active:scale-[0.99]">
          <UserPlus className="h-3.5 w-3.5" /> Add a devotee to this drive
        </button>
        <button onClick={() => { setExtForm({ name: '', mobile: '', karyakarta: karyakarta || '', outcome: '' }); setExtErr(''); }}
          title="Add someone who is not in the app (e.g. a guest or child) — only for this drive"
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-violet-400/60 bg-violet-50 px-4 py-2 text-[12.5px] font-semibold text-violet-700 hover:bg-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:hover:bg-violet-500/25 active:scale-[0.99]">
          <UserRound className="h-3.5 w-3.5" /> Add external person
        </button>
      </div>
      {extForm && createPortal(
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={() => setExtForm(null)}>
          <div className="w-full max-w-md overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border-light px-4 py-3">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold text-text-main"><IconTile icon={UserRound} tone="purple" size="sm" /> Add external person</h3>
              <button onClick={() => setExtForm(null)} className="grid h-8 w-8 place-items-center rounded-xl text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-3 p-4">
              <p className="flex items-start gap-1 text-[11px] text-text-muted"><Info className="mt-0.5 h-3 w-3 shrink-0" />For someone not in the app (a guest, a child, a relative). They're tracked in this drive only and are not added as a devotee.</p>
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><UserRound className="h-3 w-3" /> Name *</label>
                <input autoFocus value={extForm.name} onChange={e => { setExtForm(f => ({ ...f, name: e.target.value })); setExtErr(''); }} placeholder="Ritaben Anilbhai Dumaliya"
                  className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Phone className="h-3 w-3" /> Mobile</label>
                <input value={extForm.mobile} inputMode="numeric" onChange={e => { setExtForm(f => ({ ...f, mobile: e.target.value })); setExtErr(''); }} placeholder="9876543210"
                  className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Users className="h-3 w-3" /> Karyakarta</label>
                <input value={extForm.karyakarta} list="followup-karyakarta-list" onChange={e => setExtForm(f => ({ ...f, karyakarta: e.target.value }))} placeholder="Prerak Madanlal Ariwala"
                  className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><ListChecks className="h-3 w-3" /> Outcome</label>
                <select value={extForm.outcome} onChange={e => setExtForm(f => ({ ...f, outcome: e.target.value }))}
                  className="w-full rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary">
                  <option value="">No response yet</option>
                  {eventOutcomes.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
              {extErr && <p className="flex items-center gap-1 text-[11.5px] font-medium text-red-600 dark:text-red-400"><Info className="h-3 w-3" />{extErr}</p>}
              <button onClick={addExternal}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-violet-700 active:scale-[0.99]">
                <UserPlus className="h-3.5 w-3.5" /> Add to drive
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {addPick && createPortal(
        <div className="fixed inset-0 z-[110] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onClick={() => setAddPick(false)}>
          <div className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl sm:rounded-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border-light px-4 py-3">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold text-text-main"><IconTile icon={UserPlus} tone="orange" size="sm" /> Add devotee to drive</h3>
              <button onClick={() => setAddPick(false)} className="grid h-8 w-8 place-items-center rounded-xl text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
            </div>
            <div className="border-b border-border-light p-3">
              <div className="relative">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-muted" />
                <input autoFocus value={addQuery} onChange={e => setAddQuery(e.target.value)} placeholder="Search name, DOB or mobile…"
                  className="w-full rounded-xl border border-border-light bg-surface pl-10 pr-3 py-2.5 text-[12.5px] text-text-main outline-none focus:border-primary" />
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {(() => {
                const q = addQuery.trim();
                if (!q) return <p className="flex items-center justify-center gap-1 py-6 text-center text-[12px] text-text-muted"><Search className="h-3.5 w-3.5" />Type a name, DOB or mobile to find a devotee.</p>;
                const hits = devotees.filter(d => devoteeMatches(d, q)).slice(0, 30);
                if (!hits.length) return <p className="flex items-center justify-center gap-1 py-6 text-center text-[12px] text-text-muted"><SearchX className="h-3.5 w-3.5" />No devotee matches “{q}”.</p>;
                return hits.map(d => {
                  const already = !!fmap[d.id];
                  return (
                    <button key={d.id} disabled={already} onClick={() => addToDrive(d.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border border-border-light bg-surface p-2.5 text-left transition-colors ${already ? 'opacity-50' : 'hover:border-primary'} mb-1.5`}>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 truncate text-[12.5px] font-semibold text-text-main"><UserRound className="h-3.5 w-3.5 shrink-0 text-text-muted" /><span className="truncate">{shortName(d)}</span></p>
                        <p className="flex items-center gap-1 truncate text-[11px] text-text-muted"><MapPin className="h-3 w-3 shrink-0" />{d.area || 'No area'}{d.mobile ? <><Phone className="ml-1 h-3 w-3 shrink-0" />{d.mobile}</> : null}</p>
                      </div>
                      {already ? <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-3 w-3" />In drive</span>
                        : <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-[#FF862A] px-2 py-1 text-[11px] font-semibold text-white"><Plus className="h-3 w-3" />Add</span>}
                    </button>
                  );
                });
              })()}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Shared karyakarta suggestions for the per-card "Assign" inputs. */}
      <datalist id="followup-karyakarta-list">
        {karyakartaOptions.map(k => <option key={k} value={k} />)}
      </datalist>

      {/* Roster — flat grid, or grouped into collapsible areas for a family-wise drive. */}
      {(() => {
        const renderCard = (d) => {
          const f = fmap[d.id] || {};
          // All OTHER members of this devotee's family (contacted or not) — so a
          // karyakarta can mark each member coming / not coming right here.
          const famAll = d.familyId ? (familyMembers.get(d.familyId) || []).filter(m => m.id !== d.id) : [];
          // Assigned karyakarta = this follow-up's own override, else the devotee's
          // default assignee. "Done by" = who actually saved the follow-up — so if
          // Prerakbhai is assigned but Nirdoshbhai covered for him, both are visible.
          const assigned = (f.assignedTo || d.followupKaryakarta || '').trim();
          const doneBy = (f.contactedBy || '').trim();
          const coveredBy = contacted(f) && doneBy && assigned && doneBy.toLowerCase() !== assigned.toLowerCase();
          const expanded = !collapsedCards.has(d.id);
          return (
            <div key={d.id} className="rounded-xl border border-border-light bg-surface px-3 py-2.5">
              <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                {/* identity — tap to collapse/expand this card */}
                <div className="min-w-0 flex-1 cursor-pointer" onClick={() => toggleCard(d.id)}>
                  <div className="flex items-center gap-2">
                    <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-text-muted transition-transform ${expanded ? 'rotate-180' : ''}`} />
                    <UserRound className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                    <p className="text-[12.5px] font-semibold text-text-main break-words">{shortName(d)}</p>
                    {contacted(f) && <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                    {d.external
                      ? <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-violet-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" title="Tracked in this drive only — not a devotee record"><UserRound className="h-2.5 w-2.5" />External</span>
                      : f.manual && <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-primary"><UserPlus className="h-2.5 w-2.5" />Added</span>}
                    {!expanded && f.outcome && (
                      <span className={`ml-auto inline-flex shrink-0 items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${outcomeStyle(f.outcome)}`}>{React.createElement(outcomeIcon(f.outcome), { className: 'h-3 w-3' })}{f.outcome}</span>
                    )}
                  </div>
                  {expanded && <>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-text-muted">
                    <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {d.mobile || '—'}</span>
                    {/* Assigned karyakarta + who actually did the follow-up (and when). */}
                    {assigned && (
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Users className="h-3 w-3" /> Assigned: <span className="text-text-main" title={assigned}>{firstLastName(assigned)}</span>
                      </span>
                    )}
                  </p>
                  {contacted(f) && doneBy && (
                    <p className={`mt-0.5 flex items-center gap-1 text-[11px] font-medium ${coveredBy ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      <UserRound className="h-3 w-3" />
                      {coveredBy ? <>Done by {firstLastName(doneBy)} <span className="font-normal">(covered for {firstLastName(assigned)})</span></> : <>by {firstLastName(doneBy)}</>}
                      {f.contactedOn ? <span className="inline-flex items-center gap-0.5 font-normal text-text-muted"> · <CalendarDays className="h-3 w-3" />{new Date(f.contactedOn).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span> : null}
                    </p>
                  )}
                  {d.tags?.length > 0 && (() => {
                    // Show the tags that MATCH the active filter first, so it's clear
                    // why this devotee qualifies (a devotee can have many tags and the
                    // matching one may not be among the first few).
                    const matching = d.tags.filter(k => selectedTags.includes(k));
                    const rest = d.tags.filter(k => !selectedTags.includes(k));
                    const shown = [...matching, ...rest].slice(0, 3);
                    return (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {shown.map(k => (
                          <span key={k} style={tagChipStyle(k)}
                            className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold ${selectedTags.includes(k) ? 'ring-1 ring-primary ring-offset-1' : ''}`}>
                            <Tag className="h-2.5 w-2.5" />{tagLabel(k)}
                          </span>
                        ))}
                        {d.tags.length > 3 && <span className="inline-flex items-center gap-0.5 rounded-md bg-bg-base px-1.5 py-0.5 text-[9.5px] font-semibold text-text-muted"><Tags className="h-2.5 w-2.5" />+{d.tags.length - 3}</span>}
                      </div>
                    );
                  })()}
                  </>}
                </div>

                {/* actions */}
                {expanded && <div className="flex flex-wrap items-center gap-1.5">
                  {/* Call / in-person / message are collapsed by default. Tap "Log" to
                      reveal them only when you actually want to record a contact. The
                      count badge shows how many are already logged. */}
                  {(() => {
                    const n = (f.call ? 1 : 0) + (f.inPerson ? 1 : 0) + (f.message ? 1 : 0);
                    const open = !!openLog[d.id];
                    if (!open) {
                      return (
                        <button onClick={() => setOpenLog(o => ({ ...o, [d.id]: true }))}
                          title="Log how you contacted this devotee"
                          className={`flex h-7 items-center gap-1 rounded-lg border px-2 text-[11.5px] font-semibold transition-colors ${n ? 'border-primary bg-primary/10 text-primary' : 'border-border-light bg-surface text-text-muted hover:border-primary'}`}>
                          <ClipboardList className="h-3.5 w-3.5" /> Log{n ? ` (${n})` : ''}
                        </button>
                      );
                    }
                    return (
                      <>
                        <Tick on={!!f.call} onClick={() => save(d.id, { call: !f.call })} icon={PhoneCall} label="Called" />
                        <Tick on={!!f.inPerson} onClick={() => save(d.id, { inPerson: !f.inPerson })} icon={UserRound} label="Met in person" />
                        <Tick on={!!f.message} onClick={() => save(d.id, { message: !f.message })} icon={MessageSquare} label="Messaged" />
                        <button onClick={() => setOpenLog(o => ({ ...o, [d.id]: false }))} title="Hide log options"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-light bg-surface text-text-muted hover:border-primary">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    );
                  })()}

                  <select value={f.outcome || ''} onChange={e => save(d.id, { outcome: e.target.value })}
                    className={`h-7 rounded-lg border px-2 text-[11.5px] font-semibold outline-none ${outcomeStyle(f.outcome || '')}`}>
                    <option value="">No response</option>
                    {[...new Set([...eventOutcomes, ...(f.outcome ? [f.outcome] : [])])].map(o => <option key={o} value={o}>{o}</option>)}
                  </select>

                  {d.external && (
                    <button onClick={() => removeExternal(d)} title="Remove this external entry from the drive"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-light bg-surface text-text-muted hover:border-red-300 hover:text-red-600">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {telLink(d) && (
                    <a href={telLink(d)}
                      className="flex h-7 items-center gap-1 rounded-lg bg-sky-50 px-2 text-[11.5px] font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-500/25"
                      title={`Call ${d.mobile || ''}`}>
                      <PhoneCall className="h-3.5 w-3.5" /> Call
                    </a>
                  )}
                  <a href={waLink(d)} target="_blank" rel="noreferrer"
                    className="flex h-7 items-center gap-1 rounded-lg bg-emerald-50 px-2 text-[11.5px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                    title="Send WhatsApp invite">
                    <MessageSquare className="h-3.5 w-3.5" /> WA
                  </a>
                </div>}
              </div>

              {/* Family — mark each member coming / not coming right here, so a
                  mixed household (e.g. 3 coming, 2 not) can be recorded without
                  opening every member's card. Shows who already followed up too. */}
              {expanded && famAll.length > 0 && (
                <div className="mt-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-primary">
                      <Home className="h-3 w-3" /> Family members ({famAll.length})
                    </p>
                    {/* Apply one outcome to the WHOLE family (this devotee + all members)
                        in a single step. Each member can still be changed individually. */}
                    <select value="" onChange={e => { if (e.target.value) applyToFamily(d, e.target.value); }}
                      title="Set the same outcome for everyone in this family"
                      className="shrink-0 rounded-lg border border-primary/30 bg-surface px-2 py-1 text-[11px] font-semibold text-primary outline-none">
                      <option value="">Set all to…</option>
                      {eventOutcomes.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div className="mt-1.5 space-y-1.5">
                    {famAll.map((member) => {
                      const mf = fmap[member.id] || {};
                      return (
                        <div key={member.id} className="flex items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 truncate text-[12px] font-medium text-text-main"><UserRound className="h-3 w-3 shrink-0 text-text-muted" /><span className="truncate">{shortName(member)}</span></p>
                            {mf.contactedBy && <p className="flex items-center gap-0.5 truncate text-[10px] text-text-muted"><PhoneCall className="h-2.5 w-2.5 shrink-0" />by {mf.contactedBy}</p>}
                          </div>
                          <select value={mf.outcome || ''} onChange={e => save(member.id, { outcome: e.target.value })}
                            className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-semibold outline-none ${outcomeStyle(mf.outcome || '')}`}>
                            <option value="">No response</option>
                            {[...new Set([...eventOutcomes, ...(mf.outcome ? [mf.outcome] : [])])].map(o => <option key={o} value={o}>{o}</option>)}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Assign (or re-assign) the karyakarta for this devotee's follow-up.
                  Overrides the devotee's default assignee for this event only. */}
              {expanded && <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div className="relative">
              <Users className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-text-muted" />
              <input
                list="followup-karyakarta-list"
                defaultValue={f.assignedTo || ''}
                onBlur={e => { if (e.target.value.trim() !== (f.assignedTo || '')) save(d.id, { assignedTo: e.target.value.trim() }); }}
                placeholder={d.followupKaryakarta ? `Assign karyakarta (default: ${d.followupKaryakarta})` : 'Assign karyakarta…'}
                className="w-full rounded-lg border border-[#EEF2F7] bg-[#F8FAFC] py-1.5 pl-7 pr-3 text-[11.5px] text-text-main outline-none focus:border-primary dark:border-border-light dark:bg-bg-base" />
              </div>
              <div className="relative">
              <StickyNote className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-text-muted" />
              <input
                defaultValue={f.remark || ''}
                onBlur={e => { if (e.target.value !== (f.remark || '')) save(d.id, { remark: e.target.value }); }}
                placeholder="Remark (notes)…"
                className="w-full rounded-lg border border-[#EEF2F7] bg-[#F8FAFC] py-1.5 pl-7 pr-3 text-[11.5px] text-text-main outline-none focus:border-primary dark:border-border-light dark:bg-bg-base" />
              </div>
              </div>}
            </div>
          );
        };

        const shown = audience.slice(0, AUDIENCE_CAP);
        const capNote = audience.length > AUDIENCE_CAP
          ? <p className="flex items-center justify-center gap-1 text-center text-[12px] text-text-muted"><Info className="h-3.5 w-3.5" />Showing first {AUDIENCE_CAP} of {audience.length}. Use search or tags to narrow the list.</p>
          : null;
        if (audience.length === 0) {
          return <p className="flex items-center justify-center gap-1.5 py-8 text-center text-[12px] text-text-muted"><SearchX className="h-4 w-4" />No devotees match this filter.</p>;
        }

        // Family-wise drive: group the roster by area into expand/collapse sections,
        // so a karyakarta works through one area (one locality) at a time.
        if (selectedEvent?.familyWise) {
          const areaNum = (name) => {
            const n = areaNumMap[String(name || '').trim().toLowerCase()];
            return (n === undefined || n === '' || isNaN(parseInt(n, 10))) ? null : parseInt(n, 10);
          };
          const groups = new Map();
          shown.forEach(d => {
            const a = String(d.area || '').trim() || 'No area';
            if (!groups.has(a)) groups.set(a, []);
            groups.get(a).push(d);
          });
          const areas = [...groups.keys()].sort((a, b) => {
            const na = areaNum(a), nb = areaNum(b);
            if (na !== null && nb !== null) return na - nb;
            if (na !== null) return -1;
            if (nb !== null) return 1;
            return a.localeCompare(b);
          });
          return (
            <div className="space-y-3">
              {areas.map(area => {
                const list = groups.get(area);
                const collapsed = collapsedAreas.has(area);
                return (
                  <div key={area} className="overflow-hidden rounded-xl border border-border-light bg-bg-base">
                    <button onClick={() => toggleArea(area)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-surface">
                      <span className="flex items-center gap-2 text-[13px] font-semibold text-text-main">
                        <IconTile icon={MapPin} tone="orange" size="xs" /> {area}
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary"><Users className="h-3 w-3" />{list.length}</span>
                      </span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${collapsed ? '' : 'rotate-180'}`} />
                    </button>
                    {!collapsed && (
                      <div className="grid grid-cols-1 gap-2 p-3 pt-0 xl:grid-cols-2 2xl:grid-cols-3">
                        {list.map(renderCard)}
                      </div>
                    )}
                  </div>
                );
              })}
              {capNote}
            </div>
          );
        }

        return (
          <div className="grid grid-cols-1 gap-2 xl:grid-cols-2 2xl:grid-cols-3">
            {shown.map(renderCard)}
            {capNote && <div className="col-span-full">{capNote}</div>}
          </div>
        );
      })()}
    </div>
    </>
  );
}
