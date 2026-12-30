import React, { useState, useEffect, useMemo, useRef } from 'react';
import { shortName } from '../utils/names';
import { createPortal } from 'react-dom';
import PageTitle from '../components/PageTitle';
import { ActionPill } from '../components/Kit';
import { longPressActions, devoteeActions } from '../components/Gestures';
import { Copy, Search, Download, Printer, MessageCircle, Mail, Plus, Filter, QrCode, CheckSquare, X, MapPin, Phone, Trash2, Pencil, Droplet, Briefcase, GraduationCap, User, UserCheck, Users, Home, Calendar, ChevronDown, ChevronLeft, ChevronRight, MessageSquare, ShieldCheck, LayoutGrid, Table2, Cake, Heart, Gift, Mail as MailIcon, Map as MapIcon, Star, Hash, Tag, Activity, BookOpen, Building2, Layers, StickyNote, CalendarCheck, School, Smartphone, Info, Settings, Landmark, Sparkles, SlidersHorizontal, ArrowUpDown, Tags as TagsIcon, HandHeart, Crown } from 'lucide-react';
import { profileInviteLink } from '../utils/profileInvite';
import { dataService } from '../services/dataService';
import AddDevoteeWizard from '../components/AddDevoteeWizard';
import { alertDevoteeCreated, alertDevoteeSaved, alertDevoteeSaveFailed, alertError, alertInfo, confirmDialog } from '../utils/sweetAlert';
import { tagsByCategory, tagLabel, tagChipStyle } from '../services/tagCatalog';
import { useReachFilter, ReachabilityPills, REACH_PILLS, reachKeyOf } from '../context/ReachabilityFilter';
import { REACH_BY, priorityBy } from '../components/ReachDashboard';
import { isBirthdayToday, isBirthdayWithin, birthdayInfo } from '../utils/birthdays';
import { scoreMatch, devoteeSearchText } from '../utils/search';
import { focusNextOnEnter } from '../utils/formNav';
import { telHref, waHref } from '../utils/contact';
import EmptyState from '../components/EmptyState';
import Timeline from '../components/Timeline';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { useUiDensity } from '../utils/uiVariant';
import { ListSkeleton } from '../components/SkeletonLoader';
import {
  hasAnyTag, deriveAge, QUALIFICATIONS, formatFamilyRecordType, gradeDisplay
} from '../services/devoteeSchema';

// Age bands for the Divine Devotees filter.
const AGE_BANDS = {
  under15: { label: 'Under 15', test: (a) => a !== '' && a < 15 },
  '15to45': { label: '15 – 45', test: (a) => a !== '' && a >= 15 && a <= 45 },
  over45: { label: 'Over 45', test: (a) => a !== '' && a > 45 },
};

// Profile tabs -> [field, label]. 'Tags' is a special tab (no fields, renders tag UI).
const TABS = {
  'Personal':    [['name','Name'],['gender','Gender'],['dob','Date of Birth'],['bloodGroup','Blood Group'],['maritalStatus','Marital Status'],['anniversary','Anniversary']],
  'Contact':     [['mobileWhatsapp','Mobile / WhatsApp'],['address','Address'],['email','Email'],['area','Area']],
  'Education':   [['qualification','Qualification'],['grade','Grade / Standard'],['education','Education / Stream'],['educationStatus','Education Status'],['school','School / College']],
  'Profession':  [['profession','Profession'],['professionField','Field'],['companyName','Company']],
  'Satsang':     [['yuvakType','Yuvak Type'],['familyId','Family Head'],['relation','Relation to family head'],['followupKaryakarta','Follow-up Karyakarta'],['followupKaryakartaMobile','Karyakarta Mobile'],['reference','Reference']],
  'Family':      [], // special tab: lists everyone in this devotee's family (+ shows Family ID)
  'System':      [['id','Yuvak ID'],['oldNew','Devotee Type'],['status','Status'],['dateOfJoining','Date of Joining'],['notes','Notes']],
  'Tags':        [], // rendered separately
};
// Satsang fields handled by the custom family-role block (not the generic grid).
const SATSANG_ROLE_FIELDS = new Set(['familyId', 'relation']);
// Order of sections in the single-scroll LinkedIn-style profile.
const PROFILE_SECTION_ORDER = ['Personal', 'Contact', 'Satsang', 'Family', 'Education', 'Profession', 'Tags', 'System'];
// Every collapsible section key in a devotee profile (the ordered field sections
// plus the Seva and History cards) — used by Expand all / Collapse all.
const ALL_PROFILE_SECS = [...PROFILE_SECTION_ORDER, 'Seva', 'History'];
// Emoji per profile section — quick visual scanning of the single-scroll profile.
const SECTION_EMOJI = {
  Personal: '👤', Contact: '📞', Satsang: '🙏', Family: '👨‍👩‍👧', Education: '🎓',
  Profession: '💼', Tags: '🏷️', System: '⚙️',
};

// ── Professional profile theme: soft tinted cards with an icon on every label ──
const TONE = {
  blue:   { card: 'bg-[#EEF4FD] dark:bg-sky-950/30',     title: 'text-[#2A63B0] dark:text-sky-300',     chip: 'bg-[#2A63B0]', ic: 'bg-white text-[#2A63B0] dark:bg-sky-900/50 dark:text-sky-300',         line: 'border-[#DCE7FA] dark:border-sky-900/50' },
  pink:   { card: 'bg-[#FDEEF3] dark:bg-rose-950/30',    title: 'text-[#B8325A] dark:text-rose-300',    chip: 'bg-[#B8325A]', ic: 'bg-white text-[#B8325A] dark:bg-rose-900/50 dark:text-rose-300',       line: 'border-[#F8DCE5] dark:border-rose-900/50' },
  green:  { card: 'bg-[#ECF7F1] dark:bg-emerald-950/30', title: 'text-[#16794C] dark:text-emerald-300', chip: 'bg-[#16794C]', ic: 'bg-white text-[#16794C] dark:bg-emerald-900/50 dark:text-emerald-300', line: 'border-[#D3ECDD] dark:border-emerald-900/50' },
  purple: { card: 'bg-[#F5EEFC] dark:bg-violet-950/30',  title: 'text-[#7A3FB0] dark:text-violet-300',  chip: 'bg-[#7A3FB0]', ic: 'bg-white text-[#7A3FB0] dark:bg-violet-900/50 dark:text-violet-300',   line: 'border-[#E8DCF7] dark:border-violet-900/50' },
  orange: { card: 'bg-[#FDF3E8] dark:bg-orange-950/30',  title: 'text-[#B75B12] dark:text-orange-300',  chip: 'bg-[#E8711A]', ic: 'bg-white text-[#B75B12] dark:bg-orange-900/50 dark:text-orange-300',   line: 'border-[#F8E2CB] dark:border-orange-900/50' },
  teal:   { card: 'bg-[#E8F6F7] dark:bg-teal-950/30',    title: 'text-[#167680] dark:text-teal-300',    chip: 'bg-[#167680]', ic: 'bg-white text-[#167680] dark:bg-teal-900/50 dark:text-teal-300',       line: 'border-[#D2ECEE] dark:border-teal-900/50' },
  slate:  { card: 'bg-[#F1F3F5] dark:bg-slate-900/60',   title: 'text-[#4B5563] dark:text-slate-300',   chip: 'bg-[#4B5563]', ic: 'bg-white text-[#4B5563] dark:bg-slate-800 dark:text-slate-300',        line: 'border-[#E3E6EA] dark:border-slate-800' },
};
const FIELD_ICON = {
  mobile: Smartphone, whatsapp: MessageCircle, mobileWhatsapp: Smartphone, email: MailIcon, address: MapPin, area: MapIcon,
  followupKaryakarta: User, reference: UserCheck, followupKaryakartaMobile: Phone,
  gender: User, dob: Cake, age: Calendar, bloodGroup: Droplet, maritalStatus: Heart, anniversary: Gift,
  qualification: GraduationCap, grade: BookOpen, education: BookOpen, educationStatus: Activity, school: School,
  profession: Briefcase, professionField: Layers, companyName: Building2,
  yuvakType: Star, id: Hash, oldNew: Tag, status: Activity, dateOfJoining: CalendarCheck, notes: StickyNote,
};
function InfoCard({ tone, icon: Icon, title, right, children }) {
  const t = TONE[tone];
  return (
    <div className={`rounded-xl px-3 py-2 ${t.card}`}>
      <div className="flex items-center justify-between gap-2 pb-1">
        <span className={`flex items-center gap-2 text-[12.5px] font-semibold ${t.title}`}>
          <span className={`grid h-5 w-5 place-items-center rounded-md text-white ${t.chip}`}><Icon className="h-3 w-3" /></span>{title}
        </span>{right}
      </div>
      {children}
    </div>
  );
}
function IconRow({ tone, icon: Icon, label, value, action }) {
  const t = TONE[tone];
  return (
    <div className={`flex items-center gap-2.5 border-b py-1.5 last:border-0 ${t.line}`}>
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md ${t.ic}`}><Icon className="h-3 w-3" /></span>
      <span className="w-24 shrink-0 text-[11px] text-text-muted">{label}</span>
      <span className="min-w-0 flex-1 break-words whitespace-pre-wrap text-right text-[12px] font-medium leading-snug text-text-main">{value}</span>
      {action}
    </div>
  );
}

// Multi-select dropdown (checkbox list). `options` is an array of strings or
// {value,label}. `selected` is an array of values. Used for every directory filter.
function MultiSelect({ label, options, selected, onChange }) {
  const [open, setOpen] = React.useState(false);
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  const text = selected.length === 0
    ? label
    : selected.length === 1
      ? (opts.find((o) => o.value === selected[0])?.label || selected[0])
      : `${label} (${selected.length})`;
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-1 rounded-xl border px-3 py-2 text-xs font-semibold outline-none ${selected.length ? 'border-primary bg-primary/5 text-text-main' : 'border-border-light bg-bg-base text-text-muted'}`}>
        <span className="truncate">{text}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute z-50 mt-1 w-full min-w-[11rem] max-h-72 overflow-y-auto rounded-xl border border-border-light bg-surface shadow-xl p-1">
            {/* Select all / Clear (#135) */}
            <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-border-light mb-1 sticky top-0 bg-surface">
              <button type="button" onClick={() => onChange(opts.map((o) => o.value))} className="text-[11px] font-bold text-primary hover:underline">Select all</button>
              {selected.length > 0 && (
                <button type="button" onClick={() => onChange([])} className="text-[11px] font-bold text-red-500 hover:underline">Clear</button>
              )}
            </div>
            {opts.map((o) => (
              <label key={o.value} className="flex items-center gap-2 px-2 py-1.5 text-xs font-semibold text-text-main hover:bg-bg-base rounded-lg cursor-pointer">
                <input type="checkbox" checked={selected.includes(o.value)} onChange={() => toggle(o.value)} className="rounded text-primary focus:ring-primary" />
                <span className="truncate">{o.label}</span>
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Quick-select chips for small fixed option sets (gender, age, members, old/ref/new)
// — faster to tap than a dropdown. Multi-select: tapping toggles each value.
function ChipGroup({ label, icon: Icon, options, selected, onChange }) {
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const toggle = (v) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">{Icon && <Icon className="h-3 w-3" />}{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {opts.map((o) => {
          const on = selected.includes(o.value);
          return (
            <button key={o.value} type="button" onClick={() => toggle(o.value)}
              className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${on ? 'border-primary/40 bg-primary/10 text-primary font-bold' : 'border-border-light bg-surface text-text-muted hover:border-primary/40 hover:text-text-main'}`}>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const FULL_WIDTH_FIELDS = new Set(['address', 'notes']);

const WINGS = ['Yuva Wing', 'Kishore Wing', 'Bal Wing', 'Seniors Wing'];

// Display a full name as first + last only (drop middle name(s)) for compact labels.
const firstLastName = (full) => {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  return parts.length <= 2 ? parts.join(' ') : `${parts[0]} ${parts[parts.length - 1]}`;
};

const PRESET_META = {
  total: { tags: [], match: () => true, banner: 'Showing all devotees' },
  ambrish: { tags: ['ambrish'], match: (d) => (d.tags || []).includes('ambrish') && !(d.tags || []).includes('sahradyi'), banner: 'Showing devotees tagged Ambrish' },
  sahradyi: { tags: ['sahradyi'], match: (d) => (d.tags || []).includes('sahradyi') && !(d.tags || []).includes('ambrish'), banner: 'Showing devotees tagged Sahradyi' },
  karyakarta: { tags: ['karyakarta'], match: (d) => (d.tags || []).includes('karyakarta') && d.gender !== 'Female', banner: 'Showing Karyakartas (male)' },
  'karyakarta-female': { tags: ['karyakarta'], match: (d) => (d.tags || []).includes('karyakarta') && d.gender === 'Female', banner: 'Showing Female Karyakartas' },
  old: { tags: [], match: (d) => String(d.oldNew || '').trim().toLowerCase() === 'old', banner: 'Showing Old devotees' },
  female: { tags: [], match: (d) => d.gender === 'Female', banner: 'Showing female devotees' },
  male: { tags: [], match: (d) => d.gender === 'Male', banner: 'Showing male devotees' },
  'male-head': { tags: [], match: (d) => d.type === 'Primary' && d.gender === 'Male', banner: 'Showing male family heads (primary members)' },
  'female-head': { tags: [], match: (d) => d.type === 'Primary' && d.gender === 'Female', banner: 'Showing female family heads (primary members)' },
  families: {
    tags: [],
    match: (d) => d.type === 'Primary',
    banner: 'Showing primary members (head of each family)',
  },
  birthdays: {
    tags: [],
    match: (d) => isBirthdayToday(d.dob),
    banner: "Showing devotees with a birthday today",
  },
  upcomingBirthdays: {
    tags: [],
    match: (d) => isBirthdayWithin(d.dob, 30),
    banner: "Showing devotees with a birthday in the next 30 days",
  },
};

// Emoji per profile field for extra visual cues (#98).
const FIELD_EMOJI = {
  name: '🪪', mobileWhatsapp: '📱',
  firstName: '🪪', middleName: '🪪', lastName: '🪪', gender: '⚧️', dob: '🎂', bloodGroup: '🩸',
  maritalStatus: '💍', anniversary: '💕', address: '📍', mobile: '📱', whatsapp: '💬', email: '📧',
  area: '🗺️', city: '🏙️', qualification: '🎓', grade: '📘', education: '📚', educationStatus: '⏳',
  school: '🏫', profession: '💼', professionField: '🛠️', companyName: '🏢',
  yuvakType: '🧑‍🤝‍🧑', familyId: '👨‍👩‍👧', relation: '🔗', followupKaryakarta: '🙏', followupKaryakartaMobile: '📞',
  reference: '🤝', id: '🆔', status: '✅', dateOfJoining: '🗓️', notes: '📝', oldNew: '🏷️',
};

const MONTHS_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dobShort(dob) {
  if (!dob) return '';
  const d = new Date(dob);
  if (isNaN(d.getTime())) return dob;
  return `${String(d.getDate()).padStart(2, '0')}-${MONTHS_ABBR[d.getMonth()]}-${d.getFullYear()}`;
}

// Read-only audit footer for the profile's System card — shows who created the
// record and when, and (only if it was later edited) who last updated it.
function AuditFooter({ d }) {
  const fmt = (v) => {
    if (!v) return '';
    const dt = new Date(v);
    if (isNaN(dt.getTime())) return String(v);
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' · ' + dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };
  const createdOn = fmt(d.createdOn);
  const updatedOn = fmt(d.updatedOn);
  // Show the "updated" line whenever update info exists (#101) — even if it was
  // only stamped at creation, the user wants to see who/when last touched it.
  const hasUpdated = d.updatedBy || d.updatedOn;
  if (!d.createdBy && !createdOn && !hasUpdated) return null;
  return (
    <div className="mt-4 pt-3 border-t border-dashed border-border-light space-y-1.5">
      {(d.createdBy || createdOn) && (
        <p className="text-[11px] font-semibold text-text-muted flex flex-wrap items-center gap-x-1.5">
          <span>🆕 Created by</span>
          <span className="text-text-main font-bold">{d.createdBy || '—'}</span>
          {createdOn && <span>· {createdOn}</span>}
        </p>
      )}
      {hasUpdated && (
        <p className="text-[11px] font-semibold text-text-muted flex flex-wrap items-center gap-x-1.5">
          <span>✏️ Last updated by</span>
          <span className="text-text-main font-bold">{d.updatedBy || '—'}</span>
          {updatedOn && <span>· {updatedOn}</span>}
        </p>
      )}
    </div>
  );
}

// Collapsible card used for each profile section so a long profile stays tidy.
function Collapsible({ title, open, onToggle, children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border-light bg-surface">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-bg-base/50 sm:px-4">
        <span className="text-[13px] font-semibold text-text-main">{title}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="border-t border-border-light px-3 py-1.5 sm:px-4">{children}</div>}
    </div>
  );
}

// Seva section in a devotee's profile: seva they DID (as karyakarta) and seva
// RECEIVED (visits to their home). Read-only — logged from the Seva module.
function SevaSection({ devotee, open, onToggle }) {
  const [done, setDone] = React.useState([]);
  const [received, setReceived] = React.useState([]);
  const [loaded, setLoaded] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    if (!devotee?.id) return;
    // One cached request for both sides (done + received). A cache hit resolves
    // synchronously-fast, so re-opening a profile shows seva history instantly.
    const cached = dataService.peekSevaForDevotee?.(devotee.id);
    if (cached) { setDone(cached.done); setReceived(cached.received); setLoaded(true); }
    else setLoaded(false);
    dataService.getSevaForDevotee(devotee.id).then(({ done: d, received: r }) => {
      if (!alive) return;
      setDone(d || []);
      setReceived(r || []);
      setLoaded(true);
    });
    return () => { alive = false; };
  }, [devotee?.id]);

  // Build the timeline BEFORE any early return — hooks must run on every render,
  // or React throws "rendered fewer hooks than expected" (#310) when this section
  // has no seva and bails out. "received" = seva done AT this devotee's home
  // (teal); "done" = seva this karyakarta did elsewhere (orange).
  const timelineItems = useMemo(() => {
    const fmtDate = (d) => { try { return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return d; } };
    const fmtTime = (t) => {
      const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); if (!m) return t || '';
      let h = +m[1]; const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
      return `${h}:${m[2]} ${ap}`;
    };
    const timeRange = (s) => [fmtTime(s.fromTime), fmtTime(s.toTime)].filter(Boolean).join(' – ');
    const mk = (s, kind) => {
      let comps = []; try { comps = JSON.parse(s.companionsJson || '[]'); } catch (e) {}
      const isReceived = kind === 'received';
      return {
        id: s.id,
        _date: String(s.date || ''),
        color: isReceived ? '#0D9488' : '#EA580C',
        title: isReceived ? `By: ${s.karyakartaName || '—'}` : `At: ${s.visitedName || '—'}`,
        badge: s.category || null,
        subtitle: `${fmtDate(s.date)}${timeRange(s) ? ` · ${timeRange(s)}` : ''}`,
        body: (s.work || comps.length > 0) ? (
          <>
            {s.work && <p>{s.work}</p>}
            {comps.length > 0 && <p className="mt-0.5 font-semibold text-purple-600">with {comps.map((x) => x.name).join(', ')}</p>}
          </>
        ) : null,
      };
    };
    return [...received.map((s) => mk(s, 'received')), ...done.map((s) => mk(s, 'done'))]
      .sort((a, b) => b._date.localeCompare(a._date));
  }, [done, received]);

  // While the seva history is loading, still show the section (with a spinner) so a
  // devotee in a hurry doesn't think it's missing. Only once loaded AND empty do we
  // hide it entirely.
  if (!loaded) {
    return (
      <Collapsible open={open} onToggle={onToggle}
        title={<span className="flex items-center gap-2">🤝 Seva <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-border-light border-t-primary" /></span>}>
        <div className="flex items-center justify-center gap-2 py-5 text-sm font-semibold text-text-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-border-light border-t-primary" /> Loading seva history…
        </div>
      </Collapsible>
    );
  }
  if (done.length === 0 && received.length === 0) return (
    <Collapsible title={<span className="flex items-center gap-2">🤝 Seva</span>} open={open} onToggle={onToggle}>
      <p className="py-4 text-center text-[11px] text-text-muted">No seva recorded yet.</p>
    </Collapsible>
  );
  const total = done.length + received.length;
  return (
    <Collapsible title={<span className="flex items-center gap-2">🤝 Seva <span className="font-bold text-text-muted">· {total}</span></span>} open={open} onToggle={onToggle}>
      <Timeline items={timelineItems} />
    </Collapsible>
  );
}

// Edit history (old↔new) for a devotee, with admin revert. Lazy-loads on open.
const DLOG_LABEL = {
  firstName: 'First name', middleName: 'Middle name', lastName: 'Last name', name: 'Name',
  gender: 'Gender', dob: 'DOB', bloodGroup: 'Blood group', maritalStatus: 'Marital status', anniversary: 'Anniversary',
  mobile: 'Mobile', whatsapp: 'WhatsApp', email: 'Email', area: 'Area', address: 'Address', areaRoute: 'Area route',
  qualification: 'Qualification', grade: 'Grade', education: 'Education', educationStatus: 'Edu. status', school: 'School',
  profession: 'Profession', professionField: 'Field', companyName: 'Company', yuvakType: 'Yuvak type',
  familyId: 'Family', relation: 'Relation', type: 'Family role', followupKaryakarta: 'Karyakarta',
  followupKaryakartaMobile: 'Karyakarta mobile', reference: 'Reference', tags: 'Tags', notes: 'Notes',
  status: 'Status', dateOfJoining: 'Joined', photo: 'Photo', oldNew: 'Old/New',
};
const dlogLabel = (f) => DLOG_LABEL[f] || f;
const dlogVal = (v) => { const s = String(v == null ? '' : v); return s === '' ? '—' : (s.length > 50 ? s.slice(0, 50) + '…' : s); };
const DLOG_ACTION = {
  create: { label: 'Created', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  update: { label: 'Edited', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  delete: { label: 'Deleted', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
  revert: { label: 'Reverted', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' },
};
function DevoteeHistorySection({ devotee, user, open, onToggle, onReverted }) {
  const [logs, setLogs] = React.useState(null);
  const [busy, setBusy] = React.useState('');
  const isAdmin = user?.role === 'Admin';
  const load = React.useCallback(() => dataService.getDevoteeLog(devotee.id).then((l) => setLogs(l || [])), [devotee.id]);
  React.useEffect(() => { if (open && logs === null) load(); }, [open, logs, load]);

  const revert = async (log) => {
    if (!(await confirmDialog({ title: 'Revert profile?', text: 'Revert this profile to the values BEFORE this change? Current values will be replaced (the revert is itself logged).', confirmText: 'Revert' }))) return;
    setBusy(log.id);
    try { await dataService.devoteeRevert(log.id, user?.name || ''); await load(); onReverted?.(); }
    catch (e) { alertError('Could not revert', e.message); }
    finally { setBusy(''); }
  };

  const count = logs ? logs.filter((l) => l.action !== 'create').length : 0;
  return (
    <Collapsible title={<span className="flex items-center gap-2">🕓 Edit History {count > 0 && <span className="font-bold text-text-muted">· {count}</span>}</span>} open={open} onToggle={onToggle}>
      {logs === null && <p className="text-xs text-text-muted">Loading…</p>}
      {logs && logs.length === 0 && <p className="text-xs text-text-muted">No edits recorded yet.</p>}
      <div className="space-y-2">
        {(logs || []).map((log) => {
          let changes = []; try { changes = JSON.parse(log.changesJson || '[]'); } catch (e) {}
          const st = DLOG_ACTION[log.action] || { label: log.action, cls: 'bg-slate-100 text-slate-700' };
          const canRevert = isAdmin && log.action !== 'create' && !!log.beforeJson;
          return (
            <div key={log.id} className="rounded-xl border border-border-light bg-bg-base p-2.5">
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${st.cls}`}>{st.label}</span>
                <span className="text-[11px] font-semibold text-text-muted">{new Date(log.ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
                {log.actor && <span className="truncate text-[11px] text-text-muted">· {log.actor}</span>}
              </div>
              {changes.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  {changes.map((c, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-[12px]">
                      <span className="shrink-0 font-bold text-text-main">{dlogLabel(c.field)}:</span>
                      <span className="text-rose-500 line-through">{dlogVal(c.before)}</span>
                      <span className="text-text-muted">→</span>
                      <span className="font-semibold text-emerald-600">{dlogVal(c.after)}</span>
                    </div>
                  ))}
                </div>
              )}
              {log.action === 'create' && <p className="mt-1 text-[11px] text-text-muted">Profile first created.</p>}
              {log.action === 'delete' && <p className="mt-1 text-[11px] text-text-muted">Profile was deleted — revert re-creates it.</p>}
              {canRevert && (
                <button onClick={() => revert(log)} disabled={busy === log.id}
                  className="mt-2 flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-bold text-indigo-700 disabled:opacity-50 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-300">
                  {busy === log.id ? 'Reverting…' : '↺ Revert to before this'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Collapsible>
  );
}

// ── Filter-bar building blocks (shared look for every pill group) ─────────────
const PILL_ON = 'border-primary/40 bg-primary/10 text-primary font-bold';
const PILL_OFF = 'border-border-light bg-surface text-text-muted hover:border-primary/40 hover:text-text-main';
function Pill({ on, onClick, children, className = '' }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={!!on}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors [&>svg]:h-3 [&>svg]:w-3 ${on ? PILL_ON : PILL_OFF} ${className}`}>
      {children}
    </button>
  );
}
function FilterGroup({ label, icon: Icon, children, className = '' }) {
  return (
    <div className={`flex min-w-0 max-w-full flex-wrap items-center gap-1.5 ${className}`}>
      <span className="mr-0.5 inline-flex select-none items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">{Icon && <Icon className="h-3 w-3" />}{label}</span>
      {children}
    </div>
  );
}
// Vertical hairline between filter groups (desktop only).
function GroupSep() { return <span aria-hidden className="hidden xl:block h-5 w-px bg-border-light shrink-0" />; }

// Compact-dense row bits (match the Basic list): reach-tier dot + karyakarta initials.
const REACH_DOT = { 'reach-active': '#16A34A', 'reach-moderate': '#F59E0B', 'reach-50': '#EF4444', 'reach-unknown': '#94A3B8' };
const kkInitials = (name) => String(name || '').trim().split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();

export default function DevoteesPage({ user, devoteesPreset, filterPreset, onClearDevoteesPreset, openDevoteeId, onClearOpenDevotee, refreshing, familyView = false, profileOnly = false, onProfileClosed }) {
  const [allDevotees, setDevotees] = useState(() => dataService.getDevotees());
  // A Sevak sees only the families they look after (see utils/myDevotees). Admins
  // see everyone; Devotees are limited to their own family further below.
  const devotees = useMemo(() => scopeDevotees(user, allDevotees), [user, allDevotees]);
  const ui = useUiDensity();
  const scopedToMe = isScopedUser(user);
  const { sel: reachSel, setSel: setReachSel, passesReach } = useReachFilter();
  // Phones: the quick filters fold into a one-line summary until tapped open.
  const [quickOpen, setQuickOpen] = useState(false);
  // Bal / Yuva Sabha segment pills. The directory is split by the 'bal-sabha'
  // tag: "Bal Sabha" = devotees WITH it, "Yuva Sabha" = everyone WITHOUT it.
  // Default hides Bal Sabha (children) — Yuva Sabha shown, Bal Sabha off.
  const [showYuvaSabha, setShowYuvaSabha] = useState(true);
  const [showBalSabha, setShowBalSabha] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editWizard, setEditWizard] = useState(null); // devotee being edited in the gradient wizard
  const [selectedDevotee, setSelectedDevotee] = useState(null);
  // Always open a devotee profile (and any switch between family members) at the
  // very top, not wherever the previous profile was scrolled to.
  const profileScrollRef = useRef(null);
  useEffect(() => { if (selectedDevotee && profileScrollRef.current) profileScrollRef.current.scrollTop = 0; }, [selectedDevotee]);
  // Which profile sections are expanded. Defaults to the most useful ones open;
  // resets each time a different profile is opened.
  const DEFAULT_OPEN_SECS = { Personal: true }; // compact: the contact card above already shows mobile / address
  const [openSec, setOpenSec] = useState(DEFAULT_OPEN_SECS);
  const toggleSec = (k) => setOpenSec((s) => ({ ...s, [k]: !s[k] }));
  // Profile horizontal tab (Overview / Satsang / Family / …) — resets per devotee.
  const [profTab, setProfTab] = useState('Overview');
  const swipeRef = useRef(null);
  useEffect(() => { setProfTab('Overview'); }, [selectedDevotee?.id]);
  useEffect(() => { setOpenSec(DEFAULT_OPEN_SECS); /* eslint-disable-next-line */ }, [selectedDevotee?.id]);
  const [qrModalDevotee, setQrModalDevotee] = useState(null);
  const [activeTab, setActiveTab] = useState('Personal');
  const [selectedTags, setSelectedTags] = useState([]);
  const [showTagFilter, setShowTagFilter] = useState(false);
  const [showTags, setShowTags] = useState(false); // separate Tags filter section (outside Filters)
  const [sortBy, setSortBy] = useState(''); // '' = default | name | joinedDesc | joinedAsc | areaAsc | areaDesc
  // Area name (lowercased) -> assigned number from the Area Master, for area sorting.
  const areaNumMap = useMemo(() => {
    const m = {};
    (dataService.getAreas() || []).forEach(a => { if (a.name) m[String(a.name).trim().toLowerCase()] = a.number; });
    return m;
  }, [devotees]);
  // All directory filters are multi-select (arrays of selected values).
  // Karyakarta filter. `null` = ALL selected (no restriction, every pill lit).
  // An array = the explicit set of karyakartas to include ([] = none).
  const [filterKaryakartas, setFilterKaryakartas] = useState(null);
  const [filterAreas, setFilterAreas] = useState([]);
  const [filterReferences, setFilterReferences] = useState([]);
  const [filterQualifications, setFilterQualifications] = useState([]);
  const [filterAges, setFilterAges] = useState([]); // keys of AGE_BANDS
  const [filterGenders, setFilterGenders] = useState(['Male']); // Gender pills — default Male
  const [filterTypes, setFilterTypes] = useState([]); // 'Primary' | 'Family' (legacy; unused now)
  const [membersMode, setMembersMode] = useState('all'); // Members pills: 'all' | 'heads' — default All Members
  const [filterOldNews, setFilterOldNews] = useState([]); // 'Old' | 'Reference' | 'New'
  // Gender, Members and Karyakarta are now pills (always visible), so they don't
  // count toward the Filters-panel "active" badge.
  const anyFilterActive = filterAreas.length || filterReferences.length || filterQualifications.length || filterAges.length || filterOldNews.length;
  const [addWhatsappSameAsMobile, setAddWhatsappSameAsMobile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [pdfBusy, setPdfBusy] = useState(false);
  const [familyFilter, setFamilyFilter] = useState(null); // familyId -> show all its members
  const [expandedCard, setExpandedCard] = useState(null); // devotee id expanded inline
  const [tagsExpandedId, setTagsExpandedId] = useState(null); // devotee id whose full tags are shown
  // Desktop-only layout: 'grid' (dense scrollable table, default) or 'cards'.
  // Remembered per browser. Mobile always renders cards regardless.
  const [viewMode, setViewMode] = useState(() => {
    try { return localStorage.getItem('ac-devotees-view') || 'grid'; } catch { return 'grid'; }
  });
  const setView = (v) => { setViewMode(v); try { localStorage.setItem('ac-devotees-view', v); } catch {} };

  // Family heads (primary members) — used to link a family member to their head.
  const familyHeads = useMemo(() => devotees
    .filter(d => d.type === 'Primary')
    .map(d => ({ name: d.name, familyId: d.familyId || d.id, id: d.id, area: d.area }))
    .sort((a, b) => (a.name || '').localeCompare(b.name || '')), [devotees]);
  const headNameByFamilyId = useMemo(() => {
    const m = new Map();
    familyHeads.forEach(h => m.set(h.familyId, h)); // whole head record → shortName uses first/last fields
    return m;
  }, [familyHeads]);
  const familyHeadLabel = (fid) => {
    if (!fid) return '—';
    const nm = headNameByFamilyId.get(fid);
    return nm ? shortName(nm) : fid; // "Member of Ravi Papoliwala's family"
  };

  const uniqueKaryakartas = useMemo(() => [...new Set(devotees.map(d => d.followupKaryakarta).filter(Boolean))].sort(), [devotees]);
  // Karyakarta / Reference picker: ONLY real devotees' full names (no free-typed
  // short names like "Ankit Modi"). Because the value picked is always an exact
  // devotee full name, the mobile auto-fill below is a simple, reliable exact
  // match — the earlier fuzzy guessing (which worked inconsistently) is gone.
  const allDevoteeNames = useMemo(
    () => [...new Set(devotees.map(d => d.name).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [devotees]);
  // Karyakarta picker = everyone tagged "karyakarta" in the WHOLE mandal (not the
  // sevak's scoped list — a sevak must be able to hand a devotee to another
  // karyakarta, e.g. Prerakbhai → Ravibhai). Falls back to scoped names if no
  // one is tagged yet.
  const karyakartaOptions = useMemo(() => {
    const tagged = allDevotees.filter(d => d.name && (d.tags || []).includes('karyakarta')).map(d => d.name.trim());
    return tagged.length ? [...new Set(tagged)].sort((a, b) => a.localeCompare(b)) : allDevoteeNames;
  }, [allDevotees, allDevoteeNames]);
  const devoteeByName = useMemo(() => {
    const m = new Map();
    allDevotees.forEach(d => { if (d.name) m.set(d.name.trim().toLowerCase(), d); });
    return m;
  }, [allDevotees]);
  const karyakartaMobileFor = (name) => devoteeByName.get(String(name || '').trim().toLowerCase())?.mobile || '';
  // Normalize an area for de-duping: trim + collapse spaces + lowercase, so
  // "Rama ", "rama" and "Rama" collapse to one option (different names like
  // "Rama" vs "Rama Nakshatra" stay separate — merge those in the Area Master).
  const normArea_ = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  // Single, mutually-exclusive bucket for the Old/Reference/New filter. The
  // `oldNew` column is authoritative; a blank value falls back to Reference when
  // the record has a reference, else New. No devotee is ever in two buckets.
  const bucketOldNew_ = (d) => {
    const s = String(d.oldNew || '').trim().toLowerCase();
    if (s === 'old') return 'Old';
    if (s === 'reference') return 'Reference';
    if (s === 'new') return 'New';
    return String(d.reference || '').trim() ? 'Reference' : 'New';
  };
  const uniqueAreas = useMemo(() => {
    const seen = new Map();
    devotees.forEach(d => { const raw = String(d.area || '').trim(); if (!raw) return; const k = normArea_(raw); if (!seen.has(k)) seen.set(k, raw); });
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  }, [devotees]);
  const uniqueReferences = useMemo(() => [...new Set(devotees.map(d => d.reference).filter(Boolean))].sort(), [devotees]);
  // Area dropdown source (#125): the Area Master sheet names first (by their assigned
  // order), then any extra areas typed on devotee records — NOT a hardcoded list.
  const areaOptions = useMemo(() => {
    const master = (dataService.getAreas() || [])
      .filter(a => a && a.name)
      .sort((a, b) => {
        const na = parseInt(a.number, 10), nb = parseInt(b.number, 10);
        if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
        if (!isNaN(na) && isNaN(nb)) return -1;
        if (isNaN(na) && !isNaN(nb)) return 1;
        return String(a.name).localeCompare(String(b.name));
      })
      .map(a => String(a.name).trim());
    const seen = new Set(master.map(n => n.toLowerCase()));
    const extra = [...new Set(devotees.map(d => String(d.area || '').trim()).filter(Boolean))]
      .filter(n => !seen.has(n.toLowerCase())).sort((a, b) => a.localeCompare(b));
    return [...master, ...extra];
  }, [devotees]);
  // Reference picker: ONLY real devotees' full names (no free-typed short names).
  const referenceOptions = allDevoteeNames;
  const uniqueWings = useMemo(() => [...new Set(devotees.map(d => d.wing).filter(Boolean))].sort(), [devotees]);

  const toggleFilterTag = (key) => setSelectedTags((prev) =>
    prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]);

  const todayISO = new Date().toISOString().slice(0, 10);
  // New yuvak defaults: a new record is a Primary family head (self), male, joining today.
  const blankForm = { name:'', firstName:'', middleName:'', lastName:'', mobile:'', whatsapp:'', secondaryMobile:'', email:'',
    gender:'Male', dob:'', bloodGroup:'', maritalStatus:'', anniversary:'', yuvakType:'', photo:'',
    qualification:'', education:'', educationStatus:'Completed', school:'',
    profession:'', professionField:'', companyName:'',
    address:'', area:'', mandal:'Adajan',
    followupKaryakarta:'', followupKaryakartaMobile:'', reference:'', notes:'', tags:[],
    familyId:'', type:'Primary', relation:'Self', dateOfJoining: todayISO };
  const [formData, setFormData] = useState(blankForm);

  useEffect(() => {
    loadDevotees();
    // The background bootstrap can finish AFTER this page mounts; reload so devotees
    // and the Area dropdown (from AreaMaster) fill in without a manual navigate (#125).
    const onRefresh = () => loadDevotees();
    window.addEventListener('ac-data-refreshed', onRefresh);
    return () => window.removeEventListener('ac-data-refreshed', onRefresh);
  }, []);

  useEffect(() => {
    if (devoteesPreset && PRESET_META[devoteesPreset]) {
      const { tags } = PRESET_META[devoteesPreset];
      setSelectedTags(tags || []);
      setFilterKaryakartas(null); setFilterAreas([]); setFilterReferences([]);
      setFilterQualifications([]); setFilterAges([]); setFilterGenders([]);
      setFilterTypes([]); setFilterOldNews([]);
      setSearchQuery('');
      setShowTagFilter((PRESET_META[devoteesPreset].tags || []).length > 0);
    }
  }, [devoteesPreset]);

  useEffect(() => {
    if (filterPreset) {
      setFilterKaryakartas(filterPreset.karyakartas ? filterPreset.karyakartas
        : (filterPreset.karyakarta ? [filterPreset.karyakarta] : null));
      setFilterAreas(filterPreset.area ? [filterPreset.area] : []);
      setSelectedTags(Array.isArray(filterPreset.tags) ? filterPreset.tags : []);
      if (filterPreset.gender !== undefined) {
        setFilterGenders(filterPreset.gender ? (Array.isArray(filterPreset.gender) ? filterPreset.gender : [filterPreset.gender]) : []);
      }
      if (Array.isArray(filterPreset.reach)) setReachSel(filterPreset.reach);
      if (filterPreset.showBal !== undefined) setShowBalSabha(!!filterPreset.showBal);
      if (filterPreset.showYuva !== undefined) setShowYuvaSabha(!!filterPreset.showYuva);
      setSearchQuery('');
      setShowTagFilter(true);
    }
  }, [filterPreset]);

  const loadDevotees = () => setDevotees([...dataService.getDevotees()]);

  // Re-read fresh data in place when the background live-refresh finishes, so the
  // list updates WITHOUT remounting (keeps the user's search/filters/scroll) (#147).
  useEffect(() => {
    const onRefreshed = () => setDevotees([...dataService.getDevotees()]);
    window.addEventListener('ac-data-refreshed', onRefreshed);
    return () => window.removeEventListener('ac-data-refreshed', onRefreshed);
  }, []);

  const presetMeta = devoteesPreset ? PRESET_META[devoteesPreset] : null;
  const presetMatch = presetMeta?.match ?? (() => true);

  const isDevotee = user?.role === 'Devotee';
  const canEdit   = user?.role === 'Admin' || user?.role === 'Sevak';
  const canDelete = user?.role === 'Admin'; // Sevak and Devotee cannot delete
  // A devotee may edit their OWN profile (fields only — tags stay admin-only).
  const isOwnProfile = isDevotee && !!selectedDevotee && String(selectedDevotee.id) === String(user?.devoteeId);
  const canEditProfile = canEdit || isOwnProfile;

  // Privacy: a Devotee-role viewer must NOT see a FEMALE devotee's phone number
  // in any way, UNLESS she belongs to the viewer's OWN family. Admin/Sevak see
  // everything; male/other numbers are always shown. Applied at every render +
  // export point so a hidden number never even reaches the DOM.
  const myFamilyId = String(user?.familyId || user?.devoteeId || '');
  const canSeeMobileOf = (d) => {
    if (!isDevotee) return true;
    if (String(d?.gender || '') !== 'Female') return true;
    const fid = String(d?.familyId || d?.id || '');
    return !!myFamilyId && fid === myFamilyId;
  };
  const mobileOf = (d) => (canSeeMobileOf(d) ? (d?.mobile || '') : '');
  const whatsappOf = (d) => (canSeeMobileOf(d) ? (d?.whatsapp || '') : '');

  // Devotee: restrict visible records to their own family only
  const devoteeFamily = useMemo(() => {
    if (!isDevotee) return null;
    const fid = user?.familyId || user?.devoteeId;
    if (!fid) return [];
    return devotees.filter(d => d.familyId === fid || d.id === fid || d.id === user?.devoteeId);
  }, [isDevotee, devotees, user]);

  // Count members per family (to show a "Family (N)" chip on head cards).
  const familySizes = useMemo(() => {
    const m = {};
    devotees.forEach((d) => { if (d.familyId) m[d.familyId] = (m[d.familyId] || 0) + 1; });
    return m;
  }, [devotees]);

  // Head (Primary) record for each family — used to inherit the family's shared
  // address / area / follow-up karyakarta onto a new or newly-linked member.
  const headRecordByFamilyId = useMemo(() => {
    const m = new Map();
    devotees.forEach((d) => { if (d.type === 'Primary') m.set(d.familyId || d.id, d); });
    return m;
  }, [devotees]);
  // All members of the open devotee's family (head first), for the Family tab.
  const familyMembers = useMemo(() => {
    if (!selectedDevotee) return [];
    const fid = selectedDevotee.familyId;
    let list = fid ? devotees.filter((d) => d.familyId === fid) : [];
    if (!list.some((d) => d.id === selectedDevotee.id)) list = [selectedDevotee, ...list];
    const rank = (d) => (d.type === 'Primary' ? 0 : 1);
    return [...list].sort((a, b) => rank(a) - rank(b) || (b.dob || '').localeCompare(a.dob || ''));
  }, [selectedDevotee, devotees]);

  // Plain browsing (no query/tag/preset) lists heads only — family members are
  // hidden until you open their family or search for them.
  const isPlainBrowse = !isDevotee && !searchQuery && selectedTags.length === 0 && !anyFilterActive && !devoteesPreset;

  // Search matches a devotee's OWN name parts, DOB and mobile only — never
  // karyakarta / reference / address (see devoteeSearchText).
  const searchText = (d) => devoteeSearchText(d);

  // The logged-in user's own gender → used as the DEFAULT gender filter so a male
  // user browses male devotees and a female user browses female devotees. Derived
  // from their own devotee record (by id, else mobile). Unknown for staff with no
  // devotee record → no default (shows everyone).
  const userGender = useMemo(() => {
    if (user?.role === 'Admin') return ''; // Admins see everything — no gender default
    if (user?.gender === 'Male' || user?.gender === 'Female') return user.gender;
    const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
    let me = user?.devoteeId ? devotees.find(d => d.id === user.devoteeId) : null;
    if (!me && user?.mobile) me = devotees.find(d => last10(d.mobile) === last10(user.mobile));
    const g = String(me?.gender || '').trim();
    return (g === 'Male' || g === 'Female') ? g : '';
  }, [user, devotees]);

  const query = searchQuery.trim();
  // Directory total excludes Darshan-only — they are never counted or listed in
  // the default view, only when the "Darshan only" reach pill is explicitly on.
  const visibleTotal = useMemo(
    () => devotees.filter(d => reachKeyOf(d) !== 'reach-unknown').length,
    [devotees],
  );
  const filteredDevotees = useMemo(() => {
    // Devotees only see their own family — no search/filter applies
    if (isDevotee) return devoteeFamily || [];

    // Gender rule: an explicit gender chip wins; otherwise a search shows everyone
    // (so you can look up anyone by name), and plain browsing defaults to the
    // logged-in user's own gender.
    // Gender pills drive the filter directly. A search shows everyone (ignore the
    // gender pills) so you can always look someone up by name.
    const effGenders = query ? [] : filterGenders;

    let base = devotees.filter((d) => {
      if (familyFilter) return d.familyId === familyFilter; // family view: every member
      if (!passesReach(d)) return false; // app-wide Reachability pill filter
      // Bal / Yuva Sabha segment pills (Bal Sabha hidden by default).
      {
        const isBal = (d.tags || []).includes('bal-sabha');
        if (isBal && !showBalSabha) return false;
        if (!isBal && !showYuvaSabha) return false;
      }

      // Members pill: 'heads' → family heads only; 'all' → everyone (default).
      if (membersMode === 'heads' && d.type !== 'Primary') return false;
      if (filterKaryakartas && !filterKaryakartas.includes(d.followupKaryakarta)) return false;
      if (filterAreas.length && !filterAreas.some(a => normArea_(a) === normArea_(d.area))) return false;
      if (filterReferences.length && !filterReferences.includes(d.reference)) return false;
      if (filterQualifications.length && !filterQualifications.includes(d.qualification)) return false;
      if (filterAges.length && !filterAges.some(a => AGE_BANDS[a]?.test(deriveAge(d.dob)))) return false;
      if (effGenders.length && !effGenders.includes(d.gender)) return false;
      // Each devotee is in exactly ONE bucket (Old / Reference / New) so the three
      // counts never overlap and always sum to the total.
      if (filterOldNews.length && !filterOldNews.includes(bucketOldNew_(d))) return false;
      return hasAnyTag(d, selectedTags) && presetMatch(d);
    });
    if (query) {
      base = base
        .map((d) => ({ d, s: scoreMatch(searchText(d), d.name || '', query) }))
        .filter((x) => x.s >= 0)
        .sort((a, b) => b.s - a.s) // exact first, then partial, then fuzzy
        .map((x) => x.d);
    } else {
      // Default (no search) is ALWAYS alphabetical A→Z by name — the other sort
      // modes override it. Devotees are shown A–Z everywhere unless explicitly
      // sorted another way.
      const areaNum = (d) => {
        const n = areaNumMap[String(d.area || '').trim().toLowerCase()];
        return (n === undefined || n === '' || isNaN(parseInt(n, 10))) ? null : parseInt(n, 10);
      };
      base = [...base].sort((a, b) => {
        if (sortBy === 'joinedDesc') return String(b.dateOfJoining || '').localeCompare(String(a.dateOfJoining || ''));
        if (sortBy === 'joinedAsc') return String(a.dateOfJoining || '').localeCompare(String(b.dateOfJoining || ''));
        if (sortBy === 'areaAsc' || sortBy === 'areaDesc') {
          const na = areaNum(a), nb = areaNum(b);
          if (na === null && nb === null) return String(a.area || '').localeCompare(String(b.area || ''));
          if (na === null) return 1;   // unnumbered areas last
          if (nb === null) return -1;
          return sortBy === 'areaAsc' ? na - nb : nb - na;
        }
        return String(a.name || '').localeCompare(String(b.name || '')); // name A-Z
      });
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devotees, query, sortBy, areaNumMap, selectedTags, filterKaryakartas, filterAreas, filterReferences, filterQualifications, filterAges, filterGenders, membersMode, filterOldNews, familyFilter, devoteesPreset, isPlainBrowse, userGender, reachSel, showBalSabha, showYuvaSabha]);

  const familyName = familyFilter
    ? (devotees.find((d) => d.familyId === familyFilter && d.type === 'Primary')?.name
        || devotees.find((d) => d.familyId === familyFilter)?.name || familyFilter)
    : '';

  // What the Print/Excel export covers: when devotees have been hand-picked in
  // "Select" mode, export ONLY those (so you can drop a few before exporting);
  // otherwise export the whole filtered list as before.
  const exportList = useMemo(
    () => (selectedIds.size > 0 ? filteredDevotees.filter(d => selectedIds.has(d.id)) : filteredDevotees),
    [filteredDevotees, selectedIds]
  );

  // Devotee Directory → a REAL PDF the phone can save/share. The old approach opened
  // a new window and called window.print(), which on iOS just shows a bare page with
  // no print/download control. Instead we build the PDF with jsPDF + autoTable and
  // hand it to the OS share sheet (Save to Files / WhatsApp), falling back to a direct
  // download on desktop — the same proven pattern as the Ghari exports.
  const exportDirectoryPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      let jsPDF, autoTableMod;
      try { [{ jsPDF }, autoTableMod] = await Promise.all([import('jspdf'), import('jspdf-autotable')]); }
      catch {
        // A stale lazy chunk after a background update — reload once and let the user retry.
        try { if (!sessionStorage.getItem('ac-pdf-reloaded')) { sessionStorage.setItem('ac-pdf-reloaded', '1'); location.reload(); } } catch { /* ignore */ }
        throw new Error('The app was updated in the background. Reloading — please tap export again.');
      }
      const autoTable = autoTableMod.default || autoTableMod.autoTable;
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      const filterDesc = searchQuery ? `Search: "${searchQuery}"` : selectedTags.length ? `Tags: ${selectedTags.join(', ')}` : (filterKaryakartas && filterKaryakartas.length) ? `Karyakarta: ${filterKaryakartas.join(', ')}` : familyFilter ? `Family: ${familyFilter}` : 'All Devotees';
      const NAVY = [0, 49, 88];
      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();

      doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
      doc.text('Akshar Connect — Devotee Directory', 40, 44);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90, 100, 115);
      doc.text('Adajan Satsang Mandal · Swaminarayan Hariprabodham Foundation, Adajan, Surat', 40, 58);
      doc.text(`Printed: ${dateStr}  ·  Jai Swaminarayan`, pageW - 40, 44, { align: 'right' });
      doc.setTextColor(60, 70, 85); doc.setFontSize(9);
      doc.text(`Filter: ${selectedIds.size > 0 ? 'Hand-picked selection' : filterDesc}     Total: ${exportList.length} devotees`, 40, 74);

      const body = exportList.map((d, i) => [
        i + 1, d.name || '', d.address || '', firstLastName(d.followupKaryakarta) || '', mobileOf(d) || '',
      ]);
      autoTable(doc, {
        startY: 84,
        head: [['#', 'Full Name', 'Address', 'Karyakarta', 'Mobile No']],
        body,
        styles: { fontSize: 8, cellPadding: 4, overflow: 'linebreak', valign: 'top' },
        headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [244, 247, 251] },
        columnStyles: {
          0: { cellWidth: 24, halign: 'right' },
          1: { cellWidth: 120, textColor: NAVY, fontStyle: 'bold' },
          2: { cellWidth: 'auto' },
          3: { cellWidth: 80 },
          4: { cellWidth: 70 },
        },
        margin: { left: 40, right: 40 },
        didDrawPage: () => {
          const h = doc.internal.pageSize.getHeight();
          doc.setFontSize(7.5); doc.setTextColor(150, 160, 175); doc.setFont('helvetica', 'normal');
          doc.text('Akshar Connect · akshar-connect.web.app', 40, h - 18);
          doc.text('Confidential — for internal satsang use only', pageW - 40, h - 18, { align: 'right' });
        },
      });

      // Download the PDF file directly (no OS share sheet) — on desktop it saves to
      // Downloads; on mobile the browser hands over the PDF to save/open. jsPDF's save
      // handles the blob + filename across browsers.
      const filename = `Devotee_Directory_${now.toISOString().slice(0, 10)}.pdf`;
      doc.save(filename);
    } catch (e) {
      alertError('Could not create PDF', e?.message || 'Please try again.');
    } finally {
      setPdfBusy(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const name = formData.name || [formData.firstName, formData.middleName, formData.lastName].filter(Boolean).join(' ');
    // Validate required fields and tell the user exactly what is missing.
    const missing = [];
    if (!(formData.firstName || '').trim() && !name.trim()) missing.push('First Name');
    const mob = String(formData.mobile || '').trim();
    if (!mob) missing.push('Mobile number');
    else if (mob.length !== 10) missing.push('Mobile number must be 10 digits');
    if (formData.familyId && !(formData.relation || '').trim()) missing.push('Relation to family head');
    if (missing.length) { alertInfo('Please complete before saving', missing.join('\n')); return; }
    const whatsapp = addWhatsappSameAsMobile ? formData.mobile : formData.whatsapp;
    setSaving(true);
    try {
      const created = await dataService.addDevoteeAndSync({ ...formData, whatsapp, name, mandal: formData.mandal || 'Adajan' });
      loadDevotees();
      setShowAddModal(false);
      setFormData(blankForm);
      setAddWhatsappSameAsMobile(false);
      await alertDevoteeCreated(name);
      // Open the new devotee immediately so the auto-generated Family ID shows without a manual refresh.
      if (created) openProfile(created);
    } catch (err) {
      loadDevotees();
      await alertDevoteeSaveFailed(err.message);
    } finally {
      setSaving(false);
    }
  };

  const openProfile = (d) => { setSelectedDevotee(d); setActiveTab('Personal'); };

  // --- Profile tab swipe navigation ---
  const TAB_KEYS = Object.keys(TABS);
  const [slideDir, setSlideDir] = useState(1);
  const [tabAnimKey, setTabAnimKey] = useState(0); // increment to re-trigger animation
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const touchDeltaX = useRef(0);
  const tabBarRef = useRef(null);

  const goToTab = (dir, targetKey) => {
    const currentIdx = TAB_KEYS.indexOf(activeTab);
    let nextKey = targetKey;
    if (!nextKey) {
      const nextIdx = currentIdx + dir;
      if (nextIdx < 0 || nextIdx >= TAB_KEYS.length) return;
      nextKey = TAB_KEYS[nextIdx];
    }
    const resolvedDir = TAB_KEYS.indexOf(nextKey) > currentIdx ? 1 : -1;
    setSlideDir(resolvedDir);
    setTabAnimKey(k => k + 1);
    setActiveTab(nextKey);
    // Scroll active tab button into view
    setTimeout(() => {
      const bar = tabBarRef.current;
      if (!bar) return;
      const active = bar.querySelector('[data-active="true"]');
      if (active) active.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }, 30);
  };

  const onBodyTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    touchDeltaX.current = 0;
  };
  const onBodyTouchMove = (e) => {
    if (touchStartX.current == null) return;
    touchDeltaX.current = e.touches[0].clientX - touchStartX.current;
  };
  const onBodyTouchEnd = (e) => {
    if (touchStartX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchDeltaX.current = 0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      goToTab(dx < 0 ? 1 : -1);
    }
  };

  // Open a specific devotee's profile when navigated here from another screen.
  useEffect(() => {
    if (!openDevoteeId) return;
    const d = dataService.getDevotees().find((x) => x.id === openDevoteeId);
    if (d) openProfile(d);
    onClearOpenDevotee?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openDevoteeId]);

  const handleDelete = async (id) => {
    if (await confirmDialog({ title: 'Delete devotee?', text: 'Delete this devotee record? This cannot be undone.', confirmText: 'Delete', danger: true })) {
      dataService.deleteDevotee(id); loadDevotees(); setSelectedDevotee(null);
    }
  };

  const val = (v, fieldKey) => {
    if (v === undefined || v === null || v === '') return '—';
    if (fieldKey === 'type') return formatFamilyRecordType(v);
    return v;
  };
  // Combined display values for the profile view (#115/#116): full name in one line,
  // mobile + WhatsApp together.
  const fieldDisplay = (d, f) => {
    if (f === 'name') return d.name || [d.firstName, d.middleName, d.lastName].filter(Boolean).join(' ');
    if (f === 'mobileWhatsapp') {
      const m = String(mobileOf(d) || '').trim(), w = String(whatsappOf(d) || '').trim();
      if (m && w && w === m) return `${m}  ·  WhatsApp same`;
      return [m && `📱 ${m}`, w && `💬 ${w}`].filter(Boolean).join('  ·  ');
    }
    if (f === 'mobile') return mobileOf(d);
    if (f === 'whatsapp') return whatsappOf(d);
    if (f === 'grade') return gradeDisplay(d.grade, d.gradeAsOf); // current grade + as-on date (#138/#139)
    if ((f === 'dob' || f === 'anniversary') && /^\d{4}-\d{2}-\d{2}/.test(String(d[f] || ''))) return dobShort(d[f]); // dd-MMM-yyyy
    return d[f];
  };


  const renderFamilyRoleView = () => {
    const d = selectedDevotee;
    const isSelf = d.type === 'Primary';
    return (
      <div className="col-span-full flex items-start gap-2 py-1.5 text-[13px]">
        <div className="w-28 shrink-0 pt-px text-xs text-text-muted">Family role</div>
        {isSelf ? (
          <p className="text-[13px] font-semibold text-text-main">★ Head of their own family</p>
        ) : d.familyId ? (
          <div className="text-[13px] font-semibold text-text-main">
            <p>Member of <span className="text-primary font-bold">{familyHeadLabel(d.familyId)}</span>'s family</p>
            {d.relation && <p className="mt-0.5 text-xs text-text-muted">Relation: {d.relation}</p>}
          </div>
        ) : (
          <p className="text-[13px] font-semibold text-text-muted">Not linked to a family yet</p>
        )}
      </div>
    );
  };


  // Auto-open own profile for Devotee login — but NOT in the "Family" tab, which
  // shows the family member list so the devotee can pick whom to open.
  useEffect(() => {
    if (!familyView && isDevotee && user?.devoteeId && filteredDevotees.length > 0 && !selectedDevotee) {
      const own = filteredDevotees.find(d => d.id === user.devoteeId) || filteredDevotees[0];
      if (own) openProfile(own);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDevotee, filteredDevotees.length, familyView]);

  // Basic mode reuses only this page's full-screen profile: tell it when the
  // profile closes so it can drop back to its own simple list.
  const hadProfile = useRef(false);
  useEffect(() => {
    if (selectedDevotee) hadProfile.current = true;
    else if (hadProfile.current) { hadProfile.current = false; onProfileClosed?.(); }
  }, [selectedDevotee]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={profileOnly ? 'hidden' : 'w-full max-w-none px-4 pt-3 pb-6 sm:px-6 space-y-3'}>

      {/* Devotee mode — limited view banner */}
      {isDevotee && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 flex items-center gap-3">
          <User className="h-5 w-5 text-primary shrink-0" />
          <div>
            <p className="text-sm font-bold text-text-main">My Family Profile</p>
            <p className="text-xs text-text-muted">You can view and edit your profile and your family members' profiles.</p>
          </div>
        </div>
      )}

      {!isDevotee && (
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageTitle emoji="👥" title={scopedToMe ? 'My Devotees' : 'Devotee Directory'}
          sub={<>
            {filteredDevotees.length === visibleTotal
              ? `${visibleTotal} members`
              : `${filteredDevotees.length} of ${visibleTotal} members`}
            {scopedToMe ? ' · only the families you look after' : ' · view profiles, edit details, QR passes'}
          </>} />
        {canEdit && (
          <button onClick={() => { setFormData(blankForm); setShowAddModal(true); }}
            className="flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-primary-hover">
            <Plus className="h-4 w-4" /> Add New Devotee
          </button>
        )}
      </div>
      )}

      {!isDevotee && (<>
      {userGender && !filterGenders.length && !query && !familyFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-light bg-bg-base px-4 py-2.5">
          <p className="text-xs font-semibold text-text-muted">Showing <span className="font-bold text-text-main">{userGender}</span> devotees by default. Search by name or pick a gender to see others.</p>
          <button type="button" onClick={() => setFilterGenders(['Male', 'Female'])}
            className="shrink-0 text-xs font-bold text-[#FF862A] hover:underline">Show all</button>
        </div>
      )}
      {presetMeta && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
          <p className="text-xs font-bold text-text-main">{presetMeta.banner}</p>
          {onClearDevoteesPreset && (
            <button
              type="button"
              onClick={() => { onClearDevoteesPreset(); setSelectedTags([]); setShowTagFilter(false); }}
              className="text-xs font-bold text-[#FF862A] hover:underline"
            >
              Clear dashboard filter
            </button>
          )}
        </div>
      )}

      <div className="sticky top-[64px] z-30 bg-bg-base pt-2 pb-2.5 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pt-0 border-b sm:border-0 border-border-light shadow-sm sm:shadow-none mb-1 space-y-2.5">
        {/* Row 1 — search + actions */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:min-w-[260px]">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-muted" />
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, DOB (dd-MM-yyyy) or mobile"
              className="w-full rounded-xl border border-border-light bg-surface pl-10 pr-10 py-2.5 text-[13px] font-medium text-text-main outline-none focus:border-primary dark:focus:border-primary-hover" />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} title="Clear search"
                className="absolute right-2.5 top-1.5 grid h-7 w-7 place-items-center rounded-full text-text-muted hover:bg-bg-base hover:text-text-main">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={() => setShowTagFilter((s) => !s)}
              className={'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] font-medium ' +
                (anyFilterActive ? 'border-primary bg-primary text-white' : 'border-border-light bg-surface text-text-main hover:bg-bg-base')}>
              <Filter className="h-4 w-4" /> Filters{anyFilterActive ? ' (Active)' : ''}
            </button>
            <button onClick={() => setShowTags((s) => !s)}
              className={'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] font-medium ' +
                (selectedTags.length ? 'border-primary bg-primary text-white' : 'border-border-light bg-surface text-text-main hover:bg-bg-base')}>
              <Tag className="h-4 w-4" /> Tags{selectedTags.length ? ` (${selectedTags.length})` : ''}
            </button>
            <span className="relative">
            <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} title="Sort"
              className={'rounded-lg border py-2 pl-8 pr-2 text-[12.5px] font-medium outline-none ' +
                (sortBy ? 'border-primary bg-primary/5 text-text-main' : 'border-border-light bg-surface text-text-muted')}>
              <option value="">Sort: Name (A–Z)</option>
              <option value="joinedDesc">Recently joined</option>
              <option value="joinedAsc">Oldest joined</option>
              <option value="areaAsc">Area (1 → last)</option>
              <option value="areaDesc">Area (last → 1)</option>
            </select>
            </span>
            
            <div className="flex gap-2">
               <button onClick={() => { setSelectMode((v) => { if (v) setSelectedIds(new Set()); return !v; }); }}
                 title={selectMode ? 'Exit selection' : 'Select devotees to export'}
                 className={'flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors ' +
                   (selectMode ? 'border-primary bg-primary text-white' : 'border-border-light bg-surface text-text-main hover:bg-bg-base')}>
                 <CheckSquare className="h-4 w-4" /> {selectMode ? (selectedIds.size ? `${selectedIds.size} selected` : 'Selecting') : 'Select'}
               </button>
               <button onClick={exportDirectoryPdf} disabled={pdfBusy}
                 title="Download / share PDF" className="flex items-center justify-center p-2 rounded-lg border border-border-light bg-surface text-text-main hover:bg-bg-base transition-colors disabled:opacity-50">
                 <Printer className="h-4 w-4" />
               </button>
               <button onClick={async () => {
                  // Real .xlsx so it opens straight in Google Sheets / Excel (incl. mobile).
                  const XLSX = await import('xlsx');
                  const ddmmyyyy = (s) => s ? String(s).replace(/(\d{4})-(\d{2})-(\d{2})/, '$3-$2-$1') : '';
                  const data = exportList.map((d, i) => {
                    const age = deriveAge(d.dob);
                    return {
                      // Requested leading order:
                      'SN': i + 1,
                      'Full Name': d.name || '',
                      'Address': d.address || '',
                      'Mobile No': mobileOf(d) || '',
                      'DOB': ddmmyyyy(d.dob),
                      'Follow-up Karyakarta': d.followupKaryakarta || '',
                      'Reference': d.reference || '',
                      'Yuvak Type': d.yuvakType || '',
                      // then the rest of the fields:
                      'ID': d.id || '',
                      'Age': age === '' ? '' : age,
                      'Gender': d.gender || '',
                      'WhatsApp': whatsappOf(d) || '',
                      'Email': d.email || '',
                      'Area': d.area || '',
                      'Blood Group': d.bloodGroup || '',
                      'Marital Status': d.maritalStatus || '',
                      'Qualification': d.qualification || '',
                      'Education': d.education || '',
                      'Education Status': d.educationStatus || '',
                      'School/College': d.school || '',
                      'Profession': d.profession || '',
                      'Field': d.professionField || '',
                      'Company': d.companyName || '',
                      'Karyakarta Mobile': d.followupKaryakartaMobile || '',
                      'Family ID': d.familyId || '',
                      'Relation': d.relation || '',
                      'Membership': d.type === 'Primary' ? 'Head' : (d.type || ''),
                      'Old/New': d.oldNew || '',
                      'Status': d.status || '',
                      'Date of Joining': ddmmyyyy(d.dateOfJoining),
                      'Tags': Array.isArray(d.tags) ? d.tags.map(k => tagLabel(k)).join(', ') : '',
                      'Notes': d.notes || '',
                      'Created By': d.createdBy || '',
                    };
                  });
                  const ws = XLSX.utils.json_to_sheet(data);
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, 'Devotees');
                  XLSX.writeFile(wb, `Devotees_Export_${new Date().toISOString().slice(0,10)}.xlsx`);
               }} title="Export to Excel" className="flex items-center justify-center gap-2 rounded-lg border border-border-light bg-surface px-3 py-2 text-[12.5px] font-medium text-text-main hover:bg-bg-base transition-colors">
                 <Download className="h-4 w-4" /> <span className="hidden sm:inline">Export</span>
               </button>
            </div>
          </div>
        </div>

        {/* Phones: one-line summary of the quick filters; tap to show/hide them. */}
        <button type="button" onClick={() => setQuickOpen(v => !v)} aria-expanded={quickOpen}
          className="sm:hidden flex w-full items-center gap-2 rounded-xl border border-border-light bg-surface px-3.5 py-2.5 text-left">
          <span className="text-base">🎛️</span>
          <span className="min-w-0 flex-1 truncate text-xs font-bold text-text-main">
            {[
              filterGenders.length === 1 ? filterGenders[0] : 'All genders',
              membersMode === 'heads' ? 'Family heads' : 'All members',
              [showYuvaSabha && 'Yuva', showBalSabha && 'Bal'].filter(Boolean).join(' + ') || 'No sabha',
              REACH_PILLS.filter(r => reachSel.includes(r.key)).map(r => r.label).join('/') || 'No reach',
              filterKaryakartas === null ? 'All K.K.' : `${filterKaryakartas.length} K.K.`,
            ].join(' · ')}
          </span>
          <span className="shrink-0 text-[11px] font-black text-primary">{quickOpen ? 'Hide ▴' : 'Change ▾'}</span>
        </button>

        <div className={`${quickOpen ? 'block' : 'hidden'} space-y-3 sm:block`}>
        {/* Row 2 — aligned filter bar (grouped, with dividers on wide screens) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl border border-border-light bg-surface/70 px-3.5 py-2.5 shadow-[0_1px_2px_rgba(16,40,80,0.04)]">
          <FilterGroup label="Gender" icon={Users}>
            {['Male', 'Female'].map(g => (
              <Pill key={g} on={filterGenders.includes(g)}
                onClick={() => setFilterGenders(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g])}>
                {g}
              </Pill>
            ))}
          </FilterGroup>
          <GroupSep />
          <FilterGroup label="Members" icon={Home}>
            {[{ v: 'all', label: 'All Members' }, { v: 'heads', label: 'Family Head' }].map(m => (
              <Pill key={m.v} on={membersMode === m.v} onClick={() => setMembersMode(m.v)}>{m.label}</Pill>
            ))}
          </FilterGroup>
          <GroupSep />
          <FilterGroup label="Sabha" icon={Landmark}>
            <Pill on={showYuvaSabha} onClick={() => setShowYuvaSabha(v => !v)}>Yuva Sabha</Pill>
            <Pill on={showBalSabha} onClick={() => setShowBalSabha(v => !v)}>Bal Sabha</Pill>
          </FilterGroup>
          <GroupSep />
          <ReachabilityPills />
        </div>

        {/* Row 3 — Karyakarta strip (scrolls on overflow, with an edge fade) */}
        {uniqueKaryakartas.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="inline-flex shrink-0 select-none items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted"><UserCheck className="h-3 w-3" />K.K.</span>
            <div className="relative min-w-0 flex-1">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 pr-8">
                {/* "All" = every karyakarta selected (null). Toggles all on/off. */}
                <Pill on={filterKaryakartas === null}
                  onClick={() => setFilterKaryakartas(prev => prev === null ? [] : null)}>
                  All
                </Pill>
                {uniqueKaryakartas.map(k => (
                  <Pill key={k}
                    on={filterKaryakartas === null || filterKaryakartas.includes(k)}
                    className="whitespace-nowrap"
                    onClick={() => setFilterKaryakartas(prev => {
                      const cur = prev === null ? [...uniqueKaryakartas] : [...prev];
                      const next = cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k];
                      return next.length === uniqueKaryakartas.length ? null : next;
                    })}>
                    {firstLastName(k)}
                  </Pill>
                ))}
              </div>
              {/* Right edge fade — hints there's more to scroll */}
              <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-bg-base to-transparent" />
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Filter Panel — relative z-30 so its open dropdowns overlay the devotee
          grid below (the slide-up animation creates a stacking context, which
          otherwise let the list paint over a dropdown's lower items). */}
      {showTagFilter && (
        <div className="relative z-30 rounded-xl border border-border-light bg-surface shadow-sm p-4 space-y-4 animate-slide-up">
          {/* Many-option filters stay as searchable dropdowns */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <MultiSelect icon={MapPin} label="All Areas" options={uniqueAreas} selected={filterAreas} onChange={setFilterAreas} />
            <MultiSelect icon={UserCheck} label="All References" options={uniqueReferences.map(r => ({ value: r, label: firstLastName(r) }))} selected={filterReferences} onChange={setFilterReferences} />
            <MultiSelect icon={GraduationCap} label="All Qualifications" options={QUALIFICATIONS} selected={filterQualifications} onChange={setFilterQualifications} />
          </div>

          {/* Small fixed sets → quick-tap chips */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            <ChipGroup label="Old / Reference / New" icon={Sparkles} options={['Old', 'Reference', 'New']} selected={filterOldNews} onChange={setFilterOldNews} />
            <ChipGroup label="Age" icon={Cake} options={Object.entries(AGE_BANDS).map(([key, b]) => ({ value: key, label: b.label }))} selected={filterAges} onChange={setFilterAges} />
          </div>

          {/* Clear all */}
          {anyFilterActive ? (
            <button onClick={() => { setFilterAreas([]); setFilterReferences([]); setFilterQualifications([]); setFilterAges([]); setFilterOldNews([]); }}
              className="text-xs font-bold text-red-500 hover:underline">
              Clear all filters
            </button>
          ) : null}
        </div>
      )}

      {/* Tags filter — separate toggle-able section (not part of Filters) */}
      {showTags && (
        <div className="rounded-xl border border-border-light bg-surface shadow-sm p-4 space-y-3 animate-slide-up">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted">Filter by tags — showing devotees with ANY selected tag</p>
            {selectedTags.length > 0 && (
              <button onClick={() => setSelectedTags([])} className="text-xs font-bold text-red-500 hover:underline">Clear tags</button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tagsByCategory().flatMap(({ tags }) => tags).map((t) => {
              const active = selectedTags.includes(t.key);
              return (
                <button key={t.key} onClick={() => toggleFilterTag(t.key)}
                  style={active ? tagChipStyle(t.key) : undefined}
                  className={'rounded-full px-3 py-1 text-[11px] font-bold border transition-all ' +
                    (active ? '' : 'border-border-light bg-bg-base text-text-muted hover:border-primary/50 hover:text-text-main')}>
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {selectMode && (
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 animate-slide-up">
          <div className="flex items-center gap-4">
            <span className="text-sm font-bold text-text-main">{selectedIds.size} selected</span>
            <button onClick={() => {
              if (selectedIds.size === filteredDevotees.length) setSelectedIds(new Set());
              else setSelectedIds(new Set(filteredDevotees.map(d => d.id)));
            }} className="text-xs font-bold text-primary hover:underline">
              {selectedIds.size === filteredDevotees.length ? 'Deselect All' : 'Select All'}
            </button>
            {selectedIds.size > 0 && (
              <button onClick={() => setSelectedIds(new Set())} className="text-xs font-bold text-red-500 hover:underline">Clear</button>
            )}
          </div>
          <p className="text-[11px] font-semibold text-text-muted">
            {selectedIds.size > 0
              ? `Tap a devotee to add/remove · Print & Excel will export these ${selectedIds.size}.`
              : 'Tap devotees to pick them, then use Print / Excel to export just those.'}
          </p>
        </div>
      )}

      
      {filterKaryakartas && filterKaryakartas.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 mb-2 animate-slide-up">
          <p className="text-sm font-bold text-text-main flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">Karyakarta: {filterKaryakartas.length <= 3 ? filterKaryakartas.map(firstLastName).join(', ') : `${filterKaryakartas.length} selected`}</span>
          </p>
          <div className="flex items-center gap-2 text-xs font-bold text-text-main shrink-0">
            <span className="bg-surface px-2 py-1 rounded-md border border-border-light shadow-sm">{filteredDevotees.length} Devotees</span>
            <span className="bg-surface px-2 py-1 rounded-md border border-border-light shadow-sm">{new Set(filteredDevotees.map(d => d.familyId || d.id)).size} Families</span>
            <button onClick={() => setFilterKaryakartas(null)} className="text-red-500 hover:bg-red-50 px-2 py-1 rounded-md ml-1 transition-colors">Clear</button>
          </div>
        </div>
      )}

      {familyFilter && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-[#EAF0F7] px-4 py-2.5">
          <p className="text-sm font-bold text-text-main flex items-center gap-2 min-w-0">
            <Users className="h-4 w-4 shrink-0" />
            <span className="truncate">{familyName}'s family · {filteredDevotees.length} members</span>
          </p>
          <button onClick={() => setFamilyFilter(null)} className="text-xs font-bold text-[#FF862A] hover:underline shrink-0">
            Back to all
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-text-muted">
          Showing {filteredDevotees.length}{membersMode === 'heads' ? ' family heads (open a family to see its members)' : ' devotees'}
        </p>
        {/* Desktop view switch — grid (table) vs cards. Hidden on mobile. */}
        <div className="hidden md:inline-flex items-center rounded-xl border border-border-light bg-bg-base p-0.5">
          <button onClick={() => setView('grid')} title="Grid view"
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${viewMode === 'grid' ? 'bg-surface text-primary shadow-sm' : 'text-text-muted hover:text-text-main'}`}>
            <Table2 className="h-4 w-4" /> Grid
          </button>
          <button onClick={() => setView('cards')} title="Card view"
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${viewMode === 'cards' ? 'bg-surface text-primary shadow-sm' : 'text-text-muted hover:text-text-main'}`}>
            <LayoutGrid className="h-4 w-4" /> Cards
          </button>
        </div>
      </div>
      </>)}

      {refreshing ? (
        <ListSkeleton count={6} />
      ) : filteredDevotees.length > 0 ? (
        <>
        {/* ── Desktop GRID (table) view — sticky header, scrollable body ── */}
        {viewMode === 'grid' && (
          <div className="hidden md:block rounded-xl border border-border-light bg-surface shadow-sm overflow-hidden">
            <div className="overflow-auto" style={{ maxHeight: 'calc(100vh - 300px)' }}>
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-bg-base text-left text-[11px] font-black uppercase tracking-wider text-text-muted">
                    {selectMode && <th className="px-3 py-3 w-10 border-b border-border-light"></th>}
                    <th className="px-3 py-3 border-b border-border-light w-10 text-right">#</th>
                    <th className="px-4 py-3 border-b border-border-light">👤 Devotee</th>
                    <th className="px-3 py-3 border-b border-border-light">🆔 ID</th>
                    <th className="px-3 py-3 border-b border-border-light">📱 Mobile</th>
                    <th className="px-3 py-3 border-b border-border-light">🎂 DOB</th>
                    <th className="px-3 py-3 border-b border-border-light">🗺️ Area</th>
                    <th className="px-3 py-3 border-b border-border-light">🙏 Karyakarta</th>
                    <th className="px-3 py-3 border-b border-border-light">🏷️ Tags</th>
                    <th className="px-3 py-3 border-b border-border-light text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDevotees.map((devotee, i) => {
                    const sel = selectedIds.has(devotee.id);
                    const rowClick = () => {
                      if (selectMode) {
                        const n = new Set(selectedIds);
                        n.has(devotee.id) ? n.delete(devotee.id) : n.add(devotee.id);
                        setSelectedIds(n);
                      } else openProfile(devotee);
                    };
                    return (
                      <tr key={devotee.id} onClick={rowClick}
                        className={`cursor-pointer border-b border-border-light transition-colors ${sel ? 'bg-primary/5' : 'hover:bg-bg-base'}`}>
                        {selectMode && (
                          <td className="px-3 py-2.5">
                            <div className={`flex h-5 w-5 items-center justify-center rounded-md border ${sel ? 'border-primary bg-primary text-white' : 'border-border-light bg-surface'}`}>
                              {sel && <CheckSquare className="h-3.5 w-3.5" />}
                            </div>
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-right font-mono text-[11px] font-bold text-text-muted whitespace-nowrap tabular-nums">{i + 1}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img src={devotee.photo || devotee.avatar || 'https://ui-avatars.com/api/?background=003158&color=fff&bold=true&name=' + encodeURIComponent(devotee.name || '?')}
                              alt="" className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-border-light" />
                            <div className="min-w-0">
                              <p className="font-bold text-text-main truncate max-w-[220px]" title={devotee.name}>{shortName(devotee)}</p>
                              {devotee.yuvakType && <p className="text-[11px] font-semibold text-text-muted truncate">{devotee.yuvakType}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-text-muted whitespace-nowrap">{devotee.id}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-text-main">{val(mobileOf(devotee))}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-text-muted">{devotee.dob ? dobShort(devotee.dob) : '—'}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-text-muted">{devotee.area || '—'}</td>
                        <td className="px-3 py-2.5 text-text-muted"><span className="block truncate max-w-[160px]">{devotee.followupKaryakarta || '—'}</span></td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1 max-w-[220px]">
                            {(devotee.tags || []).slice(0, 3).map((k) => (
                              <span key={k} style={tagChipStyle(k)} className="rounded-full px-2 py-0.5 text-[10px] font-bold">{tagLabel(k)}</span>
                            ))}
                            {(devotee.tags || []).length > 3 && <span className="text-[10px] font-bold text-text-muted">+{devotee.tags.length - 3}</span>}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button onClick={() => setQrModalDevotee(devotee)} title="QR Pass" className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-accent hover:bg-amber-100 dark:bg-amber-950"><QrCode className="h-4 w-4" /></button>
                            <button onClick={() => openProfile(devotee)} className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-hover">Profile</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Card view — always on mobile; on desktop only when 'cards' selected ── */}
        <div className={viewMode === 'grid' ? 'md:hidden' : ''}>
        <div className={`grid ${ui.cardGrid}`}>
          {filteredDevotees.map((devotee, i) => {
            const expanded = expandedCard === devotee.id;
            const stop = (e) => e.stopPropagation();
            const rk = REACH_BY[reachKeyOf(devotee)];
            const Row = ({ icon: Icon, color, text, title }) => (
              <p className="flex items-center gap-2 text-[11.5px] text-text-muted" title={title || text}>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${color}`}><Icon className="h-3 w-3" /></span>
                <span className="min-w-0 break-words">{text}</span>
              </p>
            );
            const tel = telHref(mobileOf(devotee));
            const wa = waHref(whatsappOf(devotee) || mobileOf(devotee), `Jai Swaminarayan ${devotee.firstName || devotee.name || ''} 🙏`);
            return (
            <div key={devotee.id} data-longpress
              onContextMenu={selectMode ? undefined : longPressActions(() => devoteeActions({ d: devotee, mob: mobileOf(devotee), wa: whatsappOf(devotee), onOpen: openProfile, icons: { User, Phone, MessageCircle, Copy },
                extra: canEditProfile ? [{ label: 'Edit', icon: Pencil, tone: 'text-sky-600', onClick: () => setEditWizard(devotee) }] : [] }))}
              onClick={() => {
              if (selectMode) {
                const newSet = new Set(selectedIds);
                if (newSet.has(devotee.id)) newSet.delete(devotee.id);
                else newSet.add(devotee.id);
                setSelectedIds(newSet);
              } else {
                openProfile(devotee);
              }
            }}
              className={`relative cursor-pointer ${ui.cardRadius} border ${ui.cardPad} transition-colors ${selectedIds.has(devotee.id) ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border-light bg-surface hover:border-primary/40'}`}>
              <div className="flex items-center gap-2">
                {selectMode ? (
                  <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${selectedIds.has(devotee.id) ? 'border-primary bg-primary text-white' : 'border-border-light bg-surface'}`}>
                    {selectedIds.has(devotee.id) && <CheckSquare className="h-3.5 w-3.5" />}
                  </div>
                ) : <span className="w-4 shrink-0 text-center text-[10px] tabular-nums text-text-muted">{i + 1}</span>}
                {/* Compact-dense: reach-tier dot instead of the photo avatar. */}
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: REACH_DOT[reachKeyOf(devotee)] || '#CBD5E1' }} title={rk ? rk.name : 'Not rated'} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold leading-snug text-text-main" title={devotee.name}>{shortName(devotee)}</p>
                  <p className="truncate text-[10.5px] leading-tight text-text-muted">{[rk && rk.name, devotee.area, mobileOf(devotee)].filter(Boolean).join(' · ') || '—'}</p>
                </div>
                {kkInitials(devotee.followupKaryakarta) && <span title={`Karyakarta: ${devotee.followupKaryakarta}`} className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-black tracking-wide text-primary">{kkInitials(devotee.followupKaryakarta)}</span>}
                <div className="flex shrink-0 items-center gap-1">
                  {tel && <a href={tel} onClick={stop} title="Call" aria-label={`Call ${devotee.name}`}
                    className="grid h-7 w-7 place-items-center rounded-lg border border-border-light bg-surface text-text-muted hover:text-sky-600"><Phone className="h-3.5 w-3.5" /></a>}
                  {wa && <a href={wa} onClick={stop} target="_blank" rel="noopener noreferrer" title="WhatsApp" aria-label={`WhatsApp ${devotee.name}`}
                    className="grid h-7 w-7 place-items-center rounded-lg border border-border-light bg-surface text-emerald-600 hover:bg-emerald-50"><MessageCircle className="h-3.5 w-3.5" /></a>}
                  <button onClick={(e) => { stop(e); setExpandedCard(expanded ? null : devotee.id); }} title={expanded ? 'Show less' : 'Quick details'}
                    className="grid h-7 w-7 place-items-center rounded-lg border border-border-light bg-surface text-text-muted hover:text-text-main">
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>

              {expanded && (
                <div className="mt-2 space-y-1.5 border-t border-border-light pt-2 pl-6" onClick={stop}>
                  {devotee.address && <Row icon={Home} color="bg-[#FDF3E8] text-[#B75B12]" text={devotee.address} />}
                  {devotee.dob && <Row icon={Cake} color="bg-[#FDEEF3] text-[#B8325A]" text={dobShort(devotee.dob)} title={`DOB: ${dobShort(devotee.dob)}`} />}
                  {devotee.followupKaryakarta && <Row icon={User} color="bg-[#EEF4FD] text-[#2A63B0]" text={`Karyakarta: ${firstLastName(devotee.followupKaryakarta)}`} />}
                  {devotee.reference && <Row icon={UserCheck} color="bg-[#F5EEFC] text-[#7A3FB0]" text={`Ref: ${firstLastName(devotee.reference)}`} />}
                  {(devotee.profession || devotee.education) && <Row icon={Briefcase} color="bg-[#E8F6F7] text-[#167680]" text={[devotee.profession, devotee.education].filter(Boolean).join(' · ')} />}
                  {devotee.bloodGroup && <Row icon={Droplet} color="bg-red-50 text-red-500" text={devotee.bloodGroup} />}
                  {Array.isArray(devotee.tags) && devotee.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {devotee.tags.map((key) => <span key={key} style={tagChipStyle(key)} className="rounded-full px-2 py-px text-[10px] font-medium">{tagLabel(key)}</span>)}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="rounded bg-slate-100 px-1.5 py-px font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">{devotee.id}</span>
                    {!familyFilter && devotee.familyId && familySizes[devotee.familyId] > 1 && (
                      <button onClick={() => { setFamilyFilter(devotee.familyId); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                        className="flex items-center gap-1 rounded bg-[#F5EEFC] px-1.5 py-px text-[10px] font-medium text-[#7A3FB0]"><Users className="h-3 w-3" /> Family · {familySizes[devotee.familyId]}</button>
                    )}
                    <button onClick={() => setQrModalDevotee(devotee)} className="flex items-center gap-1 rounded bg-amber-50 px-1.5 py-px text-[10px] font-medium text-amber-700"><QrCode className="h-3 w-3" /> QR pass</button>
                    <button onClick={() => openProfile(devotee)} className="ml-auto rounded-lg bg-primary px-2.5 py-1 text-[11px] font-medium text-white hover:bg-primary-hover">Open profile</button>
                  </div>
                </div>
              )}
            </div>
            );
          })}
        </div>
        </div>
        </>
      ) : (
        <EmptyState
          icon={Search}
          title="No devotees found"
          description={searchQuery || selectedTags.length ? "Try adjusting your search query or filters." : "Your directory is empty."}
        />
      )}

      {/* Add Devotee — multi-step wizard */}
      {showAddModal && (
        <AddDevoteeWizard
          user={user}
          devotees={devotees}
          familyHeads={familyHeads}
          karyakartaOptions={karyakartaOptions}
          karyakartaMobileFor={karyakartaMobileFor}
          referenceOptions={referenceOptions}
          headRecordByFamilyId={headRecordByFamilyId}
          areaOptions={areaOptions}
          onClose={() => setShowAddModal(false)}
          onCreated={(created) => { setShowAddModal(false); loadDevotees(); alertDevoteeCreated(created?.name); if (created) openProfile(created); }}
        />
      )}

      {editWizard && (
        <AddDevoteeWizard
          user={user}
          devotees={devotees}
          familyHeads={familyHeads}
          karyakartaOptions={karyakartaOptions}
          karyakartaMobileFor={karyakartaMobileFor}
          referenceOptions={referenceOptions}
          headRecordByFamilyId={headRecordByFamilyId}
          areaOptions={areaOptions}
          editDevotee={editWizard}
          onClose={() => setEditWizard(null)}
          onSaved={(updated) => { setEditWizard(null); loadDevotees(); if (updated) setSelectedDevotee(updated); alertDevoteeSaved(updated?.name); }}
        />
      )}

      

      {/* Profile — FULL-SCREEN (not a popup): the most-used view, so it fills the
          screen for easy reading and traversal. Portal to document.body to escape
          main's animation stacking context; iOS safe areas respected. */}
      {selectedDevotee && createPortal(
        <div
          /* Full-screen, but on mobile it stops above the app's bottom nav so the
             nav stays visible/tappable across the whole app (the nav is ~56px +
             safe-area; on md+ there is no bottom nav, so it fills the screen). */
          className="fixed top-0 left-0 right-0 bottom-[calc(56px_+_env(safe-area-inset-bottom))] md:bottom-0 z-[60] bg-bg-base animate-[acFade_.18s_ease-out] flex flex-col"
          style={{
            paddingTop: 'env(safe-area-inset-top)',
            paddingLeft: 'env(safe-area-inset-left)',
            paddingRight: 'env(safe-area-inset-right)',
          }}
          /* React portals bubble events through the component tree, so stop touch
             events here — otherwise they reach App's pull-to-refresh handler and a
             stray gesture (e.g. while typing) can remount the page and drop you out
             of the profile/edit screen. */
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <div
            className="w-full flex-1 min-h-0 bg-surface relative flex flex-col overflow-hidden animate-[acPop_.22s_cubic-bezier(0.16,1,0.3,1)]"
          >
            <style>{`
              @keyframes acSlideL{from{opacity:0;transform:translateX(32px)}to{opacity:1;transform:translateX(0)}}
              @keyframes acSlideR{from{opacity:0;transform:translateX(-32px)}to{opacity:1;transform:translateX(0)}}
              @keyframes acFade{from{opacity:0}to{opacity:1}}
              @keyframes acPop{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
              /* Interesting save loader: staggered bouncing beads + light sweep */
              @keyframes acBead{0%,80%,100%{transform:translateY(0) scale(.6);opacity:.45}40%{transform:translateY(-5px) scale(1);opacity:1}}
              @keyframes acSweep{0%{transform:translateX(-120%)}100%{transform:translateX(120%)}}
              .ac-beads{display:inline-flex;align-items:center;gap:4px}
              .ac-beads i{width:6px;height:6px;border-radius:9999px;background:#fff;display:block;animation:acBead 1s infinite ease-in-out}
              .ac-beads i:nth-child(2){animation-delay:.16s}
              .ac-beads i:nth-child(3){animation-delay:.32s}
              .ac-sweep{position:absolute;inset:0;background:linear-gradient(100deg,transparent 20%,rgba(255,255,255,.28) 50%,transparent 80%);animation:acSweep 1.15s infinite}
            `}</style>

            {/* Floating close */}
            <button onClick={() => setSelectedDevotee(null)} aria-label="Close profile"
              className="absolute right-4 z-30 grid h-8 w-8 place-items-center rounded-full border border-border-light bg-surface/90 text-text-main shadow-sm backdrop-blur-sm hover:bg-surface sm:right-8"
              style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.85rem)' }}>
              <X className="h-4 w-4" />
            </button>

            <div ref={profileScrollRef} className="flex-1 min-h-0 overflow-y-auto bg-bg-base">
            {(() => {
              const sd = selectedDevotee;
              const age = deriveAge(sd.dob);
              const reach = REACH_BY[reachKeyOf(sd)];
              const prio = priorityBy(sd);
              const showMob = canSeeMobileOf(sd) && val(sd.mobile) !== '—';
              const bday = birthdayInfo(sd.dob);
              const facts = [sd.yuvakType, sd.professionField || sd.profession, age !== '' ? `${age} yrs` : '', sd.gender].filter(Boolean);
              const pill = 'whitespace-nowrap rounded px-1.5 py-px text-[10px] font-medium';
              const has = (v) => v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim() !== '—';
              const row = (f, label, value) => ({ f, label, value });
              // Field rows for a section (only filled values), same filters as before.
              const rowsOf = (sec, skip = []) => {
                const isBalP = sd.yuvakType === 'Bal';
                const showGradeP = isBalP || sd.educationStatus === 'Pursuing';
                return (TABS[sec] || []).filter(([f]) => {
                  if (skip.includes(f) || SATSANG_ROLE_FIELDS.has(f)) return false;
                  if (sec === 'Education') {
                    if (isBalP && (f === 'qualification' || f === 'education' || f === 'educationStatus')) return false;
                    if (f === 'grade' && !showGradeP) return false;
                  }
                  return has(val(fieldDisplay(sd, f), f));
                }).map(([f, label]) => row(f, label, String(val(fieldDisplay(sd, f), f))));
              };
              const mob = mobileOf(sd), wa = whatsappOf(sd);
              const contactRows = [
                mob && row('mobile', 'Mobile', mob),
                wa && wa !== mob && row('whatsapp', 'WhatsApp', wa),
                has(sd.email) && row('email', 'Email', sd.email),
                has(sd.address) && row('address', 'Address', sd.address),
                has(sd.area) && row('area', 'Area', sd.area),
                has(sd.followupKaryakarta) && row('followupKaryakarta', 'Karyakarta', firstLastName(sd.followupKaryakarta)),
                has(sd.reference) && row('reference', 'Reference', firstLastName(sd.reference)),
              ].filter(Boolean);
              const personalRows = [
                has(sd.gender) && row('gender', 'Gender', sd.gender),
                has(sd.dob) && row('dob', 'Birthday', dobShort(sd.dob) + (bday ? ` · turns ${bday.turning}` : '')),
                age !== '' && row('age', 'Age', `${age} yrs`),
                ...rowsOf('Personal', ['name', 'gender', 'dob']),
              ].filter(Boolean);
              const satsangRows = rowsOf('Satsang', ['followupKaryakarta', 'reference']);
              const eduRows = rowsOf('Education'), workRows = rowsOf('Profession'), sysRows = rowsOf('System');
              const canHistory = user?.role === 'Admin' || user?.role === 'Sevak';
              // 4 sections only; swipe left/right on the content to move between them.
              const tabs = ['Overview', 'Family & Work', 'Satsang & Seva', canHistory ? 'Tags & History' : 'Tags'];
              const tab = tabs.includes(profTab) ? profTab : 'Overview';
              const goTab = (dir) => {
                const next = tabs[tabs.indexOf(tab) + dir];
                if (!next) return;
                setProfTab(next);
                requestAnimationFrame(() => document.querySelector(`[data-prof-tab="${next}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }));
              };
              const onSwipeStart = (e) => { const t = e.touches[0]; swipeRef.current = { x: t.clientX, y: t.clientY }; };
              const onSwipeEnd = (e) => {
                const st = swipeRef.current; swipeRef.current = null;
                if (!st) return;
                const t = e.changedTouches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
                if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goTab(dx < 0 ? 1 : -1);
              };
              // Birthday box shows the full birthdate + the countdown; it spans 2 columns so dd-MMM-yyyy fits.
              const stats = [['Age', age !== '' ? `${age} yrs` : '—', 'green'], ['Family', String(familyMembers.length || 1), 'purple'], ['Area', sd.area || '—', 'blue']];
              // Groww-style quick action pill at the end of a row (Call / Chat / Mail / Map / Wish).
              const fn = sd.firstName || String(sd.name || '').split(' ')[0] || '';
              const actionFor = (f) => {
                if (f === 'mobile' && mob) return <ActionPill tone="green" icon={Phone} href={`tel:${mob}`}>Call</ActionPill>;
                if (f === 'whatsapp' && wa) return <ActionPill tone="green" icon={MessageCircle} href={waHref(wa, `Jai Swaminarayan ${fn} 🙏`)} target="_blank">Chat</ActionPill>;
                if (f === 'email' && sd.email) return <ActionPill tone="blue" icon={MailIcon} href={`mailto:${sd.email}`}>Mail</ActionPill>;
                if (f === 'address' && sd.address) return <ActionPill tone="blue" icon={MapIcon} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([sd.address, sd.area, 'Surat'].filter(Boolean).join(', '))}`} target="_blank">Map</ActionPill>;
                if (f === 'dob' && (wa || mob)) return <ActionPill tone="pink" icon={Gift} href={waHref(wa || mob, `🎂 Happy Birthday ${fn}! Jai Swaminarayan 🙏`)} target="_blank">Wish</ActionPill>;
                return null;
              };
              const rows = (tone, list) => list.map(r => <IconRow key={r.f + r.label} tone={tone} icon={FIELD_ICON[r.f] || Info} label={r.label} value={r.value} action={actionFor(r.f)} />);
              const empty = (t) => <p className="py-4 text-center text-[11px] text-text-muted">{t}</p>;
              return (
                <div className="mx-auto w-full max-w-4xl px-3 pt-3 pb-6 sm:px-6 sm:pt-4" data-enter-nav onKeyDown={focusNextOnEnter}>
                  {/* ── Profile card ── */}
                  <div className="relative overflow-hidden rounded-2xl p-3 shadow-sm sm:p-4">
                    {/* Option 10 — soft gradient blobs behind a frosted glass card, big photo */}
                    <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 12% 8%, #F8C58C, transparent 42%), radial-gradient(circle at 92% 14%, #F19A52, transparent 44%), radial-gradient(circle at 50% 100%, #F6B37A, transparent 46%)', opacity: 0.95 }} />
                    <div className="relative rounded-2xl border border-white/60 bg-white/55 p-4 shadow-[0_14px_34px_-18px_rgba(120,70,20,.5)] backdrop-blur-md dark:border-white/10 dark:bg-slate-900/55">
                    <div className="flex items-center gap-4 pr-9 sm:pr-10">
                      <img src={sd.photo || sd.avatar || 'https://ui-avatars.com/api/?background=E8711A&color=ffffff&bold=true&size=256&name=' + encodeURIComponent(sd.name || '?')}
                        alt={sd.name} className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-lg ring-4 ring-white/80 dark:ring-white/15 sm:h-24 sm:w-24" />
                      <div className="min-w-0 flex-1">
                        <h2 className="text-[17px] font-bold leading-snug text-text-main break-words sm:text-lg">{sd.name}</h2>
                        {facts.length > 0 && <p className="mt-0.5 text-[11.5px] text-text-muted">{facts.join(' · ')}</p>}
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {reach && <span className={`${pill} ${reach.chip}`}>{reach.name}</span>}
                          {prio && <span className={`${pill} inline-flex items-center gap-0.5 bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300`}><Star className="h-2.5 w-2.5" />Priority</span>}
                          {(sd.tags || []).includes('swayam-sevak') && <span className={`${pill} inline-flex items-center gap-0.5 bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300`}>Swayam Sevak</span>}
                          {sd.type && <span className={`${pill} inline-flex items-center gap-0.5 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300`}>{sd.type === 'Primary' ? 'Head of family' : 'Family member'}</span>}
                          <span className={`${pill} inline-flex items-center gap-0.5 bg-slate-100 font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300`}>{sd.id}</span>
                        </div>
                      </div>
                    </div>
                    {/* Quick actions — round buttons with a label below (contact-app style). */}
                    {(() => {
                      const fn = sd.firstName || String(sd.name || '').split(' ')[0] || '';
                      const acts = [
                        mob && { k: 'call', label: 'Call', icon: Phone, href: `tel:${mob}`, cls: 'bg-primary text-white' },
                        (wa || mob) && { k: 'wa', label: 'WhatsApp', icon: MessageCircle, href: waHref(wa || mob, `Jai Swaminarayan ${fn} 🙏`), blank: true, cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
                        showMob && profileInviteLink(sd) && { k: 'inv', label: 'Invite', icon: ShieldCheck, href: profileInviteLink(sd), blank: true, cls: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
                        canEditProfile && { k: 'edit', label: 'Edit', icon: Pencil, onClick: () => setEditWizard(selectedDevotee), cls: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
                        canEditProfile && canDelete && { k: 'del', label: 'Delete', icon: Trash2, onClick: () => handleDelete(sd.id), cls: 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300' },
                      ].filter(Boolean);
                      if (!acts.length) return null;
                      return (
                        <div className="mt-3 flex justify-around gap-1 border-t border-[#F8DCC1]/70 pt-2.5 dark:border-white/10">
                          {acts.map(a => {
                            const inner = <><span className={`grid h-9 w-9 place-items-center rounded-full ${a.cls}`}><a.icon className="h-4 w-4" /></span><span className="text-[10.5px] font-medium text-text-main">{a.label}</span></>;
                            const cls = 'flex min-w-[3.5rem] flex-col items-center gap-1 rounded-lg py-0.5 active:scale-95 transition-transform';
                            return a.href
                              ? <a key={a.k} href={a.href} target={a.blank ? '_blank' : undefined} rel={a.blank ? 'noreferrer' : undefined} className={cls} title={a.label}>{inner}</a>
                              : <button key={a.k} type="button" onClick={a.onClick} className={cls} title={a.label}>{inner}</button>;
                          })}
                        </div>
                      );
                    })()}
                    <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                      <div className={`col-span-2 min-w-0 rounded-lg px-2 py-1.5 ${TONE.pink.card}`}>
                        <p className={`flex items-center gap-0.5 truncate text-[10px] ${TONE.pink.title} opacity-80`}><Cake className="h-2.5 w-2.5 shrink-0" />{!bday ? 'Birthday' : bday.isToday ? 'Today 🎉' : bday.daysUntil === 1 ? 'Tomorrow' : `in ${bday.daysUntil} days`}</p>
                        <p className={`whitespace-nowrap text-[12px] font-semibold ${TONE.pink.title}`}>{sd.dob ? dobShort(sd.dob) : '—'}</p>
                      </div>
                      {stats.map(([k, v, t]) => (
                        <div key={k} className={`min-w-0 rounded-lg px-2 py-1.5 ${TONE[t].card}`}>
                          <p className={`flex items-center gap-0.5 text-[10px] ${TONE[t].title} opacity-80`}>{React.createElement({ Age: CalendarCheck, Family: Users, Area: MapPin }[k] || Info, { className: 'h-2.5 w-2.5' })}{k}</p>
                          <p className={`truncate text-[12px] font-semibold ${TONE[t].title}`}>{v}</p>
                        </div>
                      ))}
                    </div>
                    </div>
                  </div>

                  {prio && (
                    <div className="mt-2 rounded-xl bg-violet-50 px-3 py-2 text-[11.5px] text-violet-800 dark:bg-violet-950/40 dark:text-violet-200">
                      ⭐ <b className="font-semibold">{prio} told you to follow up on priority.</b> Contact and meet ASAP. 🙏
                    </div>
                  )}

                  {/* ── Horizontal tabs (sticky) — no long scrolling ── */}
                  <div className="sticky top-0 z-20 -mx-3 mt-2 border-b border-border-light bg-bg-base/95 px-3 backdrop-blur sm:-mx-6 sm:px-6">
                    <div className="flex gap-4 overflow-x-auto [scrollbar-width:none]">
                      {tabs.map(t => (
                        <button key={t} data-prof-tab={t} onClick={(e) => { setProfTab(t); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}
                          className={`shrink-0 border-b-2 py-2.5 text-[12px] transition-colors ${tab === t ? 'border-primary font-semibold text-primary' : 'border-transparent text-text-muted hover:text-text-main'}`}>{t}</button>
                      ))}
                    </div>
                  </div>

                  <div key={tab} onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd}
                    className="mt-2.5 grid min-h-[45vh] grid-cols-1 items-start gap-2.5 sm:grid-cols-2">
                    {tab === 'Overview' && (<>
                      <InfoCard tone="blue" icon={Phone} title="Contact">{contactRows.length ? rows('blue', contactRows) : empty('No contact details yet.')}</InfoCard>
                      <InfoCard tone="pink" icon={User} title="Personal">{personalRows.length ? rows('pink', personalRows) : empty('No personal details yet.')}</InfoCard>
                    </>)}

                    {tab === 'Satsang & Seva' && (<>
                      <InfoCard tone="green" icon={Star} title="Satsang">
                        {satsangRows.length ? rows('green', satsangRows) : empty('No satsang details yet.')}
                      </InfoCard>
                      <SevaSection devotee={sd} open onToggle={() => {}} />
                    </>)}

                    {tab === 'Family & Work' && (<>
                      <InfoCard tone="purple" icon={Users} title={`Family · ${familyMembers.length}`}
                        right={<span className="font-mono text-[10px] text-text-muted">{sd.familyId || '—'}</span>}>
                        <IconRow tone="purple" icon={Home} label="Family role" value={sd.type === 'Primary' ? 'Head of their own family'
                          : sd.familyId ? `Member of ${familyHeadLabel(sd.familyId)}'s family${sd.relation ? ` · ${sd.relation}` : ''}` : 'Not linked to a family yet'} />
                        {familyMembers.map((m) => {
                          const mAge = deriveAge(m.dob);
                          const isThis = m.id === sd.id;
                          return (
                            <button key={m.id} onClick={() => { if (!isThis) openProfile(m); }}
                              className={`flex w-full items-center gap-2.5 border-b py-1.5 text-left last:border-0 ${TONE.purple.line} ${isThis ? 'cursor-default' : ''}`}>
                              <img src={m.photo || m.avatar || 'https://ui-avatars.com/api/?background=F4EEFC&color=7A3FB0&bold=true&name=' + encodeURIComponent(m.name || '?')}
                                alt={m.name} className="h-7 w-7 shrink-0 rounded-full object-cover" />
                              <span className="min-w-0 flex-1">
                                <span className="block text-[12px] font-medium text-text-main break-words">{shortName(m)}{isThis && <span className="ml-1 text-[10px] text-primary">(this profile)</span>}</span>
                                <span className="block text-[11px] text-text-muted">{m.type === 'Primary' ? 'Head of family' : (m.relation || 'Member')}{mAge !== '' ? ` · ${mAge} yrs` : ''}</span>
                              </span>
                              {mobileOf(m) && (
                                <a href={`tel:${mobileOf(m)}`} onClick={(e) => e.stopPropagation()} title={mobileOf(m)}
                                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border-light bg-surface text-text-muted hover:text-primary"><Phone className="h-3 w-3" /></a>
                              )}
                              {!isThis && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-muted" />}
                            </button>
                          );
                        })}
                        {familyMembers.length <= 1 && empty('No other family members linked yet.')}
                      </InfoCard>
                      {eduRows.length > 0 && <InfoCard tone="teal" icon={GraduationCap} title="Education">{rows('teal', eduRows)}</InfoCard>}
                      {workRows.length > 0 && <InfoCard tone="orange" icon={Briefcase} title="Profession">{rows('orange', workRows)}</InfoCard>}
                      {!eduRows.length && !workRows.length && <InfoCard tone="orange" icon={Briefcase} title="Work">{empty('No education or profession details yet.')}</InfoCard>}
                    </>)}

                    {tab.startsWith('Tags') && (<>
                      <InfoCard tone="orange" icon={Tag} title="Tags">
                        {(sd.tags || []).length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 py-1.5">
                            {(sd.tags || []).map((key) => <span key={key} style={tagChipStyle(key)} className="rounded-full px-2 py-0.5 text-[11px] font-medium">{tagLabel(key)}</span>)}
                          </div>
                        ) : empty('No tags yet.')}
                        {canEdit && <p className="pb-1 text-[11px] text-text-muted">Edit tags from <b className="font-semibold">Edit Profile</b>.</p>}
                      </InfoCard>
                      <InfoCard tone="slate" icon={Settings} title="System">
                        {rows('slate', sysRows)}
                        <AuditFooter d={sd} />
                      </InfoCard>
                      {canHistory && <div className="sm:col-span-2">
                        <DevoteeHistorySection devotee={sd} user={user} open onToggle={() => {}}
                          onReverted={() => { const fresh = dataService.getDevoteeById(sd.id); if (fresh) setSelectedDevotee(fresh); setDevotees(dataService.getDevotees()); }} />
                      </div>}
                    </>)}
                  </div>
                </div>
              );
            })()}
            </div>

            {/* Footer actions — safe-area handled by the overlay padding now */}
          </div>
        </div>
      , document.body)}

      {/* QR Modal */}
      {qrModalDevotee && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-xl bg-surface p-6 shadow-2xl text-center relative">
            <button onClick={() => setQrModalDevotee(null)} className="absolute right-4 top-4 text-text-muted hover:text-text-main"><X className="h-5 w-5" /></button>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#FF862A] block mb-1">Akshar Connect Pass</span>
            <h3 className="text-lg font-bold text-text-main mb-4">{qrModalDevotee.name}</h3>
            <div className="mx-auto flex h-48 w-48 items-center justify-center rounded-xl border-4 border-primary bg-slate-950 p-4 shadow-inner">
              <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrModalDevotee.id)}`} alt="QR" className="h-full w-full rounded-xl bg-surface p-2" />
            </div>
            <p className="mt-4 text-xs font-bold text-text-main">{qrModalDevotee.id}</p>
            <p className="text-[11px] text-slate-400 mt-1">Scan at sabha entry for instant attendance</p>
          </div>
        </div>
      , document.body)}
    </div>
  );
}
