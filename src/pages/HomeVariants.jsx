import React, { useEffect, useMemo, useState } from 'react';
import {
  Users, Home as HomeIcon, Sparkles, UserCheck, HandHeart, ChevronRight, Search,
  Phone, Calendar, TrendingUp, Award, BookOpen, Bus, Star, ArrowRight,
  Plus, CheckCircle2, PhoneCall, Cake,
} from 'lucide-react';
import { dataService } from '../services/dataService';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { getAllNavItems } from '../utils/navItems';
import DarshanSlider from '../components/DarshanSlider';
import { Avatar, ContactButtons, firstName } from '../components/BasicUi';
import {
  ReachHero, ReachTiles, PriorityCard, SwayamSevakCard, reachCounts,
  isPriority, isSwayamSevak, priorityBy, TOTAL_KEYS, SADBHAV_KEYS,
  ReachBadge, REACH_BY,
} from '../components/ReachDashboard';
import { useReachFilter, reachKeyOf } from '../context/ReachabilityFilter';
import { birthdayInfo } from '../utils/birthdays';

// ─────────────────────────────────────────────────────────────────────────────
// Alternative Home interfaces. Each layout presents the SAME data in a
// structurally different way — this is the "different UI" axis (distinct from
// the colour/font theme). The original look stays in DashboardPage ("classic").
// ─────────────────────────────────────────────────────────────────────────────

const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

function useHomeData(user) {
  const [devotees, setDevotees] = useState([]);
  useEffect(() => {
    const read = () => setDevotees(scopeDevotees(user, dataService.getDevotees()));
    read();
    window.addEventListener('ac-data-refreshed', read);
    return () => window.removeEventListener('ac-data-refreshed', read);
  }, [user]);
  const reach = useMemo(() => reachCounts(devotees), [devotees]);
  const priority = useMemo(() => devotees.filter(isPriority).sort((a, b) => String(a.name).localeCompare(String(b.name))), [devotees]);
  const swayam = useMemo(() => devotees.filter(isSwayamSevak).sort((a, b) => String(a.name).localeCompare(String(b.name))), [devotees]);
  const karyakarta = useMemo(() => devotees.filter(d => (d.tags || []).includes('karyakarta')).length, [devotees]);
  return { devotees, reach, priority, swayam, karyakarta };
}

// Shared navigation helpers (mirror the Classic dashboard's behaviour).
function useHomeNav(user, setActivePage) {
  const { setSel } = useReachFilter();
  const openCounted = (preset) => { setSel(TOTAL_KEYS); setActivePage('devotees', { devoteesPreset: preset }); };
  const openByTag = (key) => setActivePage('devotees', { filterPreset: { tags: [key] } });
  const openReach = (key) => { const keys = key === 'sadbhav' ? SADBHAV_KEYS : [key]; setSel(keys); setActivePage('devotees', { devoteesPreset: 'total' }); };
  return { openCounted, openByTag, openReach };
}

const WANT_TOOLS = ['devotees', 'followups', 'attendance', 'calendar', 'reports', 'ghari', 'swadhyay', 'bus', 'vato', 'feed'];
function toolItems(user, max = 8) {
  const items = getAllNavItems(user, 'advanced');
  return WANT_TOOLS.map(id => items.find(i => i.id === id)).filter(Boolean).slice(0, max);
}

function heroStats(reach, karyakarta, swayam, openCounted, openByTag) {
  return [
    [reach.total, 'devotees', () => openCounted('total')],
    [reach.families, 'families', () => openCounted('families')],
    [reach.ambrish, 'ambrish', () => openCounted('ambrish')],
    ...(karyakarta ? [[karyakarta, 'karyakarta', () => openByTag('karyakarta')]] : []),
    ...(swayam.length ? [[swayam.length, 'swayam sevak', () => openByTag('swayam-sevak')]] : []),
  ];
}

// ── Variant: DASHBOARD — KPI tiles up top, data-dense ──────────────────────
function DashboardLayout({ user, setActivePage }) {
  const { reach, priority, swayam, karyakarta } = useHomeData(user);
  const { openCounted, openByTag, openReach } = useHomeNav(user, setActivePage);
  const scoped = isScopedUser(user);
  const kpis = [
    { n: reach.total, l: 'Devotees', ic: Users, on: () => openCounted('total') },
    { n: reach.families, l: 'Families', ic: HomeIcon, on: () => openCounted('families') },
    { n: reach.ambrish, l: 'Ambrish', ic: Sparkles, on: () => openCounted('ambrish') },
    { n: karyakarta, l: 'Karyakarta', ic: UserCheck, on: () => openByTag('karyakarta') },
    { n: swayam.length, l: 'Swayam Sevak', ic: HandHeart, on: () => openByTag('swayam-sevak') },
    { n: reach.sadbhav, l: 'Sadbhav', ic: TrendingUp, on: () => openReach('sadbhav') },
  ];
  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6">
      <div className="mb-4">
        <p className="text-[11px] font-medium text-text-muted">{greet()} · Jay Swaminarayan 🙏</p>
        <h1 className="font-display text-xl font-bold text-text-main">{firstName(user?.name) || 'Welcome'}, {scoped ? 'your devotees' : 'our mandal'}</h1>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {kpis.map(k => (
          <button key={k.l} onClick={k.on} className="rounded-xl border border-border-light bg-surface p-3 text-left shadow-xs transition-all hover:border-primary/40 hover:shadow-md">
            <k.ic className="h-5 w-5 text-primary" />
            <p className="mt-2 text-2xl font-bold tabular-nums text-text-main">{k.n}</p>
            <p className="text-[11px] font-medium text-text-muted">{k.l}</p>
          </button>
        ))}
      </div>
      <div className="mt-4">
        <ReachTiles counts={reach} onPick={openReach} ofLabel={scoped ? 'of your devotees' : 'of all devotees'} />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PriorityCard list={priority} onOpen={(d) => setActivePage('devotees', { openDevoteeId: d.id })} />
        <SwayamSevakCard whole={!scoped} list={swayam} onOpen={(d) => setActivePage('devotees', { openDevoteeId: d.id })} />
      </div>
    </div>
  );
}

// ── Variant: LIST — compact rows, utilitarian, fast ────────────────────────
function ListRow({ icon: Ic, label, sub, onClick, right }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-bg-base active:bg-black/5">
      {Ic && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Ic className="h-4.5 w-4.5" /></span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-text-main">{label}</span>
        {sub && <span className="block truncate text-[11px] text-text-muted">{sub}</span>}
      </span>
      {right ?? <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" />}
    </button>
  );
}
function ListLayout({ user, setActivePage }) {
  const { reach, priority, swayam, karyakarta } = useHomeData(user);
  const { openCounted, openByTag, openReach } = useHomeNav(user, setActivePage);
  const tools = toolItems(user);
  const chips = [
    [reach.total, 'Devotees', () => openCounted('total')],
    [reach.families, 'Families', () => openCounted('families')],
    [reach.sadbhav, 'Sadbhav', () => openReach('sadbhav')],
    [reach.ambrish, 'Ambrish', () => openCounted('ambrish')],
    [karyakarta, 'Karyakarta', () => openByTag('karyakarta')],
    [swayam.length, 'Swayam', () => openByTag('swayam-sevak')],
  ];
  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-6">
      <h1 className="font-display text-lg font-bold text-text-main">{greet()}, {firstName(user?.name) || 'Welcome'} 🙏</h1>
      <button onClick={() => window.dispatchEvent(new Event('ac-open-search'))}
        className="mt-3 flex w-full items-center gap-3 rounded-xl border border-border-light bg-surface px-4 py-2.5 text-left text-sm text-text-muted">
        <Search className="h-4 w-4" /> Search devotees, vato, events…
      </button>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
        {chips.map(([n, l, on]) => (
          <button key={l} onClick={on} className="flex shrink-0 items-baseline gap-1.5 rounded-full border border-border-light bg-surface px-3 py-1.5">
            <span className="text-sm font-bold tabular-nums text-primary">{n}</span>
            <span className="text-[11px] font-medium text-text-muted">{l}</span>
          </button>
        ))}
      </div>

      <p className="mt-5 mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">Quick links</p>
      <div className="divide-y divide-border-light overflow-hidden rounded-xl border border-border-light bg-surface">
        {tools.map(t => <ListRow key={t.id} icon={t.icon} label={t.label} onClick={() => setActivePage(t.id)} />)}
      </div>

      {priority.length > 0 && (<>
        <p className="mt-5 mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">Priority follow-up · {priority.length}</p>
        <div className="divide-y divide-border-light overflow-hidden rounded-xl border border-border-light bg-surface">
          {priority.slice(0, 8).map(d => (
            <div key={d.id} className="flex items-center gap-2.5 px-4 py-2">
              <button onClick={() => setActivePage('devotees', { openDevoteeId: d.id })} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                <Avatar id={d.id} name={d.name} size="h-8 w-8 text-[11px]" />
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-text-main">{d.name}</span>
                  <span className="block truncate text-[11px] text-text-muted">Ref: {priorityBy(d)}{d.area ? ` · ${d.area}` : ''}</span></span>
              </button>
              <ContactButtons d={d} small waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
            </div>
          ))}
        </div>
      </>)}
    </div>
  );
}

// ── Variant: MINIMAL — essentials only, lots of air ────────────────────────
function MinimalLayout({ user, setActivePage }) {
  const { reach, karyakarta } = useHomeData(user);
  const { openCounted } = useHomeNav(user, setActivePage);
  const nums = [[reach.total, 'Devotees', () => openCounted('total')], [reach.families, 'Families', () => openCounted('families')], [reach.ambrish, 'Ambrish', () => openCounted('ambrish')]];
  const actions = [
    { l: 'Devotees', ic: Users, id: 'devotees' },
    { l: 'Follow-up', ic: Phone, id: 'followups' },
    { l: 'Calendar', ic: Calendar, id: 'calendar' },
    { l: 'Reports', ic: TrendingUp, id: 'reports' },
  ];
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center px-6 py-12 text-center">
      <p className="text-sm text-text-muted">{greet()} · Jay Swaminarayan 🙏</p>
      <h1 className="mt-1 font-display text-2xl font-bold text-text-main">{firstName(user?.name) || 'Welcome'}</h1>

      <div className="mt-8 flex w-full items-stretch justify-center gap-3">
        {nums.map(([n, l, on]) => (
          <button key={l} onClick={on} className="flex-1 rounded-2xl border border-border-light bg-surface py-4 shadow-xs transition-transform active:scale-95">
            <p className="text-3xl font-bold tabular-nums text-primary">{n}</p>
            <p className="mt-0.5 text-[11px] font-medium text-text-muted">{l}</p>
          </button>
        ))}
      </div>

      <div className="mt-6 grid w-full grid-cols-2 gap-3">
        {actions.map(a => (
          <button key={a.id} onClick={() => setActivePage(a.id)}
            className="flex flex-col items-center gap-2 rounded-2xl border border-border-light bg-surface py-6 shadow-xs transition-all hover:border-primary/40 active:scale-95">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary"><a.ic className="h-5 w-5" /></span>
            <span className="text-[13px] font-semibold text-text-main">{a.l}</span>
          </button>
        ))}
      </div>

      <button onClick={() => window.dispatchEvent(new Event('ac-open-search'))}
        className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary">
        <Search className="h-4 w-4" /> Search anything
      </button>
    </div>
  );
}

// ── Variant: MAGAZINE — imagery & content forward ──────────────────────────
function MagazineLayout({ user, setActivePage }) {
  const { reach, priority, swayam, karyakarta } = useHomeData(user);
  const { openCounted, openByTag, openReach } = useHomeNav(user, setActivePage);
  const [thought, setThought] = useState(null);
  useEffect(() => { try { const t = dataService.getThoughts?.() || []; setThought(t[Math.floor(Math.random() * t.length)] || null); } catch (e) {} }, []);
  const scoped = isScopedUser(user);
  return (
    <div className="mx-auto w-full max-w-4xl px-3 py-4 sm:px-6">
      <div className="overflow-hidden rounded-2xl shadow-sm"><DarshanSlider /></div>

      {thought && (
        <button onClick={() => setActivePage('vato')} className="mt-4 block w-full rounded-2xl border border-border-light bg-surface p-6 text-left shadow-xs transition-colors hover:border-primary/40">
          <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary"><Sparkles className="h-4 w-4" /> Today's Inspiration</span>
          <p className="mt-3 font-display text-xl font-semibold italic leading-relaxed text-text-main">“{thought.thought}”</p>
          <p className="mt-3 text-xs font-semibold text-text-muted">{thought.author}</p>
        </button>
      )}

      <div className="mt-4"><ReachHero title={`${firstName(user?.name) || 'Welcome'}, ${scoped ? 'your devotees' : 'our mandal'}`} counts={reach}
        stats={heroStats(reach, karyakarta, swayam, openCounted, openByTag)} /></div>

      <div className="mt-4"><ReachTiles counts={reach} onPick={openReach} ofLabel={scoped ? 'of your devotees' : 'of all devotees'} /></div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PriorityCard list={priority} onOpen={(d) => setActivePage('devotees', { openDevoteeId: d.id })} />
        <SwayamSevakCard whole={!scoped} list={swayam} onOpen={(d) => setActivePage('devotees', { openDevoteeId: d.id })} />
      </div>
    </div>
  );
}

// ── Variant: SEVA — task board: who to call today (from attached preview) ──
// Shared data for the Seva ("task board") home — the most recent follow-up drive,
// this week's birthdays and (if cached) sabha attendance. All real data; nothing
// is fabricated — tiles that have no data hide or show a neutral placeholder.
function useSevaData(user) {
  const { devotees, reach, priority } = useHomeData(user);
  const drive = useMemo(() => {
    const evs = [...dataService.getEvents()].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const ev = evs[0];
    if (!ev) return null;
    const fs = dataService.getFollowupsForEvent(ev.id);
    const isDone = (f) => !!(f && (f.call || f.inPerson || f.message || f.outcome));
    const done = fs.filter(isDone).length;
    const total = fs.length;
    // Which devotees are already contacted on this drive (for the Call-today chips).
    const contactedIds = new Set(fs.filter(isDone).map(f => String(f.devoteeId)));
    return { ev, done, total, pending: Math.max(0, total - done), pct: total ? Math.round((done / total) * 100) : 0, contactedIds };
  }, [devotees]);
  const bdays = useMemo(() => devotees
    .map(d => ({ d, bi: birthdayInfo(d.dob) }))
    .filter(x => x.bi && x.bi.daysUntil <= 7)
    .sort((a, b) => a.bi.daysUntil - b.bi.daysUntil), [devotees]);
  const bToday = bdays.filter(x => x.bi.daysUntil === 0).length;
  const att = useMemo(() => {
    const a = dataService.getCachedGroupAttendance();
    if (!a?.sessions?.length) return null;
    const tot = a.sessions.reduce((s, x) => s + (x.total ? x.present / x.total : 0), 0);
    const avg = Math.round((tot / a.sessions.length) * 100);
    const spark = a.sessions.slice(0, 8).reverse().map(x => (x.total ? Math.round((x.present / x.total) * 100) : 0));
    return { avg, spark };
  }, [devotees]);
  return { devotees, reach, priority, drive, bdays, bToday, att };
}

// Status pills carry an icon + word as well as colour, so they stay legible
// without relying on hue (colour-blind friendly).
const sevaPill = {
  green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  violet: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  blue: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  orange: 'bg-orange-50 text-primary dark:bg-orange-500/15 dark:text-orange-300',
};

function SevaLayout({ user, setActivePage }) {
  const { devotees, reach, priority, drive, bdays, bToday, att } = useSevaData(user);
  const { openCounted } = useHomeNav(user, setActivePage);
  const scoped = isScopedUser(user);
  // Call-today chips: All / Pending / Registered, by this drive's contacted set.
  const [callTab, setCallTab] = useState('all');
  const contactedIds = drive?.contactedIds || new Set();
  const isReg = (d) => contactedIds.has(String(d.id));
  const actions = [
    { l: 'Follow-up', ic: Phone, id: 'followups' },
    { l: 'Attendance', ic: CheckCircle2, id: 'attendance' },
    { l: 'Calendar', ic: Calendar, id: 'calendar' },
    { l: 'Add', ic: Plus, id: 'devotees' },
  ];
  const kpis = [
    { l: scoped ? 'My devotees' : 'Our devotees', v: reach.total, ic: Users, tone: 'orange', on: () => openCounted('total') },
    { l: 'Priority to call', v: priority.length, ic: PhoneCall, tone: 'amber', on: () => setActivePage('followups') },
    { l: 'Sabha attendance', v: att ? `${att.avg}%` : '—', ic: TrendingUp, tone: 'green', on: () => setActivePage('attendance') },
    { l: 'Birthdays (7 days)', v: bdays.length, ic: Cake, tone: 'violet', on: () => setActivePage('calendar') },
  ];
  // Table / call list: priority devotees first, then the rest.
  const rows = useMemo(() => {
    const p = new Set(priority.map(d => d.id));
    return [...priority, ...devotees.filter(d => !p.has(d.id))];
  }, [priority, devotees]);

  const DriveCard = (
    drive ? (
      <div className="rounded-2xl border border-border-light bg-surface p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="flex min-w-0 items-center gap-1.5 text-[14px] font-bold text-text-main"><PhoneCall className="h-4 w-4 shrink-0 text-primary" /><span className="truncate">{drive.ev.title || 'Latest drive'}</span></span>
          <span className="shrink-0 rounded-full bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-primary dark:bg-orange-500/15">Live</span>
        </div>
        <div className="mt-3 flex items-center gap-4">
          <span className="relative grid h-[88px] w-[88px] shrink-0 place-items-center rounded-full"
            style={{ background: `conic-gradient(var(--primary) ${drive.pct * 3.6}deg, color-mix(in srgb, var(--primary) 15%, transparent) 0deg)` }}>
            <span className="grid h-[66px] w-[66px] place-items-center rounded-full bg-surface">
              <span className="text-[18px] font-bold text-text-main">{drive.pct}%</span>
            </span>
          </span>
          <div className="min-w-0 flex-1 space-y-1.5 text-[13px]">
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Contacted <b className="ml-auto">{drive.done}</b></div>
            <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /><PhoneCall className="h-3.5 w-3.5 text-amber-600" /> Pending <b className="ml-auto">{drive.pending}</b></div>
          </div>
        </div>
        <button onClick={() => setActivePage('followups')} className="mt-3 w-full rounded-xl bg-primary py-2.5 text-center text-[13px] font-bold text-white active:scale-[0.99]">
          <PhoneCall className="mr-1 inline h-3.5 w-3.5" /> Open drive ({drive.pending})
        </button>
      </div>
    ) : null
  );

  const AttendanceCard = (
    att ? (
      <div className="rounded-2xl border border-border-light bg-surface p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[14px] font-bold text-text-main"><TrendingUp className="h-4 w-4 text-primary" /> Sabha attendance</span>
          <span className="text-[11px] text-text-muted">Last {att.spark.length} sabhas</span>
        </div>
        <div className="flex h-[70px] items-end gap-1.5">
          {att.spark.map((h, i) => (
            <span key={i} className={`flex-1 rounded-t-md ${i === att.spark.length - 1 ? 'bg-primary' : 'bg-primary/25'}`} style={{ height: `${Math.max(8, h)}%` }} title={`${h}%`} />
          ))}
        </div>
      </div>
    ) : null
  );

  const BirthdaysCard = (
    bdays.length ? (
      <div className="rounded-2xl border border-border-light bg-surface p-3 shadow-xs">
        <div className="mb-1 flex items-center justify-between px-1">
          <span className="flex items-center gap-1.5 text-[14px] font-bold text-text-main"><Cake className="h-4 w-4 text-primary" /> Birthdays</span>
        </div>
        {bdays.slice(0, 5).map(({ d, bi }) => (
          <div key={d.id} className="flex items-center gap-2.5 border-t border-border-light px-1 py-2 first:border-t-0">
            <Avatar id={d.id} name={d.name} size="h-8 w-8 text-[11px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-text-main">{d.name}</span>
              <span className="block truncate text-[11px] text-text-muted">{bi.daysUntil === 0 ? 'Today 🎂' : `in ${bi.daysUntil} day${bi.daysUntil === 1 ? '' : 's'}`}{d.area ? ` · ${d.area}` : ''}</span>
            </span>
            <ContactButtons d={d} small waText={`🎂 Happy birthday ${firstName(d.name)}! 🙏`} />
          </div>
        ))}
      </div>
    ) : null
  );

  const callReg = priority.filter(isReg);
  const callPending = priority.filter(d => !isReg(d));
  const callFiltered = callTab === 'pending' ? callPending : callTab === 'registered' ? callReg : priority;
  const callChips = [
    ['all', 'All', priority.length, null],
    ['pending', 'Pending', callPending.length, PhoneCall],
    ['registered', 'Registered', callReg.length, CheckCircle2],
  ];
  const CallList = (
    <div className="rounded-2xl border border-border-light bg-surface p-3 shadow-xs">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="flex items-center gap-1.5 text-[14px] font-bold text-text-main"><PhoneCall className="h-4 w-4 text-primary" /> Call today</span>
        <button onClick={() => setActivePage('followups')} className="text-[12px] font-semibold text-primary">See all ›</button>
      </div>
      <div className="mb-1 flex flex-wrap gap-1.5 px-1">
        {callChips.map(([id, label, n, Ic]) => (
          <button key={id} onClick={() => setCallTab(id)} aria-pressed={callTab === id}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${callTab === id ? 'border-primary bg-primary/10 text-primary' : 'border-border-light bg-surface text-text-muted hover:text-text-main'}`}>
            {Ic && <Ic className="h-3 w-3" />}{label} <span className="opacity-70">{n}</span>
          </button>
        ))}
      </div>
      {priority.length === 0 ? (
        <p className="px-1 py-6 text-center text-[13px] text-text-muted">No priority calls today 🙏</p>
      ) : callFiltered.length === 0 ? (
        <p className="px-1 py-6 text-center text-[13px] text-text-muted">{callTab === 'registered' ? 'No one contacted yet.' : 'All done — nothing pending 🙏'}</p>
      ) : callFiltered.slice(0, 6).map(d => {
        const reg = isReg(d);
        return (
        <div key={d.id} className="flex items-center gap-2.5 border-t border-border-light px-1 py-2 first:border-t-0">
          <button onClick={() => setActivePage('devotees', { openDevoteeId: d.id })} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
            <Avatar id={d.id} name={d.name} size="h-9 w-9 text-[12px]" />
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold text-text-main">{d.name}</span>
              <span className="flex items-center gap-1.5 text-[11px] text-text-muted"><span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-semibold ${reg ? sevaPill.green : sevaPill.amber}`}>{reg ? <><CheckCircle2 className="h-2.5 w-2.5" /> Registered</> : <><PhoneCall className="h-2.5 w-2.5" /> To call</>}</span>{d.area ? <span className="truncate">{d.area}</span> : null}</span>
            </span>
          </button>
          <ContactButtons d={d} small waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
        </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* ── MOBILE ─────────────────────────────────────────────────────── */}
      <div className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-6 lg:hidden">
        <button onClick={() => openCounted('total')} className="block w-full rounded-2xl border border-border-light bg-surface p-4 text-left shadow-xs">
          <span className="flex items-center gap-1.5 text-[12px] font-semibold text-text-muted"><Users className="h-4 w-4 text-primary" /> {scoped ? 'My devotees' : 'Our devotees'}</span>
          <div className="mt-1 flex items-center justify-between">
            <span className="font-display text-3xl font-bold text-text-main">{reach.total}</span>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[12px] font-semibold text-primary">{reach.families} families</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {bToday > 0 && <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${sevaPill.violet}`}><Cake className="h-3 w-3" /> {bToday} birthday{bToday === 1 ? '' : 's'} today</span>}
            {priority.length > 0 && <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${sevaPill.amber}`}><PhoneCall className="h-3 w-3" /> {priority.length} to call</span>}
          </div>
        </button>

        {drive && <div className="mt-3">{DriveCard}</div>}

        <div className="mt-3 grid grid-cols-4 gap-2.5 text-center">
          {actions.map(a => (
            <button key={a.l} onClick={() => setActivePage(a.id)} className="flex flex-col items-center gap-1.5">
              <span className="grid h-14 w-full place-items-center rounded-2xl border border-border-light bg-surface text-primary shadow-xs transition-transform active:scale-95"><a.ic className="h-5 w-5" /></span>
              <span className="text-[11px] font-semibold text-text-muted">{a.l}</span>
            </button>
          ))}
        </div>

        <div className="mt-4">{CallList}</div>
        {bdays.length > 0 && <div className="mt-4">{BirthdaysCard}</div>}
        {att && <div className="mt-4">{AttendanceCard}</div>}
      </div>

      {/* ── DESKTOP ────────────────────────────────────────────────────── */}
      <div className="mx-auto hidden w-full max-w-6xl px-6 py-6 lg:block">
        <div className="mb-5">
          <h1 className="font-display text-[22px] font-bold text-text-main">Jay Swaminarayan, {firstName(user?.name) || 'Karyakarta'} 🙏</h1>
          <p className="mt-1 text-[13px] text-text-muted">Here's your seva for today.{priority.length ? ` ${priority.length} call${priority.length === 1 ? '' : 's'} are waiting.` : ''}</p>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-5">
          {/* left */}
          <div className="min-w-0 space-y-5">
            <div className="grid grid-cols-4 gap-3">
              {kpis.map(k => (
                <button key={k.l} onClick={k.on} className="rounded-2xl border border-border-light bg-surface p-4 text-left shadow-xs transition-colors hover:border-primary/40">
                  <span className={`mb-2 grid h-9 w-9 place-items-center rounded-xl ${sevaPill[k.tone]}`}><k.ic className="h-4.5 w-4.5" /></span>
                  <span className="block text-[11.5px] text-text-muted">{k.l}</span>
                  <span className="block font-display text-2xl font-bold text-text-main">{k.v}</span>
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-border-light bg-surface p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[15px] font-bold text-text-main"><Users className="h-4 w-4 text-primary" /> {scoped ? 'My devotees' : 'Devotees'}</span>
                <button onClick={() => openCounted('total')} className="text-[12.5px] font-semibold text-primary">View all {reach.total} ›</button>
              </div>
              <div className="overflow-hidden rounded-xl border border-border-light">
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="bg-bg-base text-left text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                      <th className="px-3 py-2">Devotee</th><th className="px-3 py-2">Area</th><th className="px-3 py-2">Reach</th><th className="px-3 py-2 text-right">Contact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 8).map(d => (
                      <tr key={d.id} className="border-t border-border-light">
                        <td className="px-3 py-2">
                          <button onClick={() => setActivePage('devotees', { openDevoteeId: d.id })} className="flex items-center gap-2.5 text-left">
                            <Avatar id={d.id} name={d.name} size="h-8 w-8 text-[11px]" />
                            <span className="font-semibold text-text-main">{d.name}{isPriority(d) && <span className={`ml-1.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 align-middle text-[10px] font-semibold ${sevaPill.amber}`}><Star className="h-2.5 w-2.5" /> Priority</span>}</span>
                          </button>
                        </td>
                        <td className="px-3 py-2 text-text-muted">{d.area || '—'}</td>
                        <td className="px-3 py-2">{REACH_BY[reachKeyOf(d)] ? <ReachBadge k={reachKeyOf(d)} /> : <span className="text-text-muted">—</span>}</td>
                        <td className="px-3 py-2"><div className="flex justify-end"><ContactButtons d={d} small waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} /></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* right rail */}
          <div className="min-w-0 space-y-5">
            {DriveCard}
            {AttendanceCard}
            {BirthdaysCard}
          </div>
        </div>
      </div>
    </>
  );
}

export default function HomeVariants({ variant, user, setActivePage }) {
  if (variant === 'seva') return <SevaLayout user={user} setActivePage={setActivePage} />;
  if (variant === 'dashboard') return <DashboardLayout user={user} setActivePage={setActivePage} />;
  if (variant === 'list') return <ListLayout user={user} setActivePage={setActivePage} />;
  if (variant === 'minimal') return <MinimalLayout user={user} setActivePage={setActivePage} />;
  if (variant === 'magazine') return <MagazineLayout user={user} setActivePage={setActivePage} />;
  return null; // 'classic' is rendered by DashboardPage itself
}
