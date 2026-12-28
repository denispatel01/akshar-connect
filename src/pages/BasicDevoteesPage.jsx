import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { shortName } from '../utils/names';
import { Copy, ChevronDown, ChevronRight, MapPin, PhoneCall, MessageCircle, Search, Target, Phone, Handshake, Sparkles, User, Home, LayoutList, BadgeCheck, Sun, CloudSun, Eye, CircleHelp, SearchX, Cake, Settings2, UsersRound, UserCheck, Star } from 'lucide-react';
import { dataService } from '../services/dataService';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { birthdayInfo, birthdayLabel } from '../utils/birthdays';
import { reachKeyOf } from '../context/ReachabilityFilter';
import { Card, Avatar, ContactButtons, Chips, SearchBox, ageOf, firstName } from '../components/BasicUi';
import { REACH_BY, SADBHAV_KEYS, ReachBadge, PriorityBadge, PriorityCard, StatCard, HomeRoles, TotalDevoteesCard, RecentlyAdded, TodaysBirthdays, SamaiyoCountdown, MyActivity, BalSabhaNextSunday, AmrutSeats, reachCounts, isPriority, passesGroup, passesKey, familyReachMap, isSwayamSevak, SwayamSevakBadge, SwayamSevakCard, ExpandCollapseAll, useCollapsible, isCounted, isAmbrish } from '../components/ReachDashboard';
import { useUiDensity } from '../utils/uiVariant';

// Tiles that filter the on-page list to a tag/group (within this sevak's own
// devotees). Each predicate matches the number shown on its hero stat tile.
const TAG_FILTERS = {
  ambrish: { label: 'Ambrish', pred: (d) => isCounted(d) && isAmbrish(d) },
  karyakarta: { label: 'Karyakarta', pred: (d) => (d.tags || []).includes('karyakarta') },
  'swayam-sevak': { label: 'Swayam Sevak', pred: isSwayamSevak },
};

// The full profile (edit, tags, QR, timeline) is reused from the Advanced page.
const DevoteesPage = lazy(() => import('./DevoteesPage'));

// ─────────────────────────────────────────────────────────────────────────────
// Basic mode = this ONE screen. A sevak sees every devotee in the families they
// look after, a dashboard of how close each one is (Regular / Sadbhav 75+50 /
// darshan only — totals count Regular + Sadbhav),
// priority devotees (introduced by Rakeshbhai / Ashishbhai) to contact first,
// and their yuva seva: give a personal touch to Warm (75%) / Distant (50%)
// devotees, and get
// introduced (via Digeshbhai) to anyone they don't know yet.
// ─────────────────────────────────────────────────────────────────────────────

const PAGE = 60;
const norm = (s) => String(s || '').toLowerCase();

// Coordinator a sevak contacts to get introduced to devotees they don't know.
const COORDINATOR = { name: 'Digeshbhai', mobile: '9924598434' };

import { longPressActions, devoteeActions } from '../components/Gestures';

// Reach-tier dot colour + initials of the follow-up karyakarta (e.g. "RP").
const REACH_DOT = { 'reach-active': '#16A34A', 'reach-moderate': '#F59E0B', 'reach-50': '#EF4444', 'reach-unknown': '#94A3B8' };
const kkInitials = (name) => String(name || '').trim().split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();

// Compact-dense devotee row (nav mockup design #8): a reach-colour dot, the name
// with a tight meta line, the karyakarta's initials, and call + WhatsApp.
function PersonRow({ d, onOpen, compact = false }) {
  const age = ageOf(d.dob);
  const bi = birthdayInfo(d.dob);
  const soon = bi && bi.daysUntil <= 7;
  const rk = reachKeyOf(d);
  const kk = kkInitials(d.followupKaryakarta);
  const sub = [age != null ? `${age} yrs` : null, d.relation && d.relation !== 'Self' ? d.relation : null, d.area || null].filter(Boolean).join(' · ');
  return (
    <div className="flex items-center gap-2 py-2" data-longpress
      onContextMenu={longPressActions(() => devoteeActions({ d, mob: d.mobile || d.whatsapp, wa: d.whatsapp || d.mobile, onOpen, icons: { User, Phone, MessageCircle, Copy } }))}>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: REACH_DOT[rk] || '#CBD5E1' }} title={rk ? REACH_BY[rk]?.name : 'Not rated'} />
      <button onClick={() => onOpen(d)} className="flex min-w-0 flex-1 flex-col items-start text-left">
        <span className="flex w-full items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold leading-snug text-text-main">{shortName(d)}</span>
          {isPriority(d) && <PriorityBadge />}
          {isSwayamSevak(d) && <SwayamSevakBadge />}
          {soon && <b className="shrink-0 text-[11px] font-semibold text-violet-600">🎂</b>}
        </span>
        {sub && <span className="max-w-full truncate text-[10.5px] leading-tight text-text-muted">{sub}</span>}
      </button>
      {kk && <span title={`Karyakarta: ${d.followupKaryakarta}`} className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-black tracking-wide text-primary">{kk}</span>}
      <ContactButtons d={d} small waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
    </div>
  );
}

// Desktop-only table view of the people list (cards stay on mobile).
function PersonTable({ list, onOpen }) {
  const Th = ({ children, className = '' }) => <th className={`px-3 py-2.5 ${className}`}>{children}</th>;
  return (
    <div className="hidden overflow-hidden rounded-2xl border border-border-light bg-surface shadow-xs md:block">
      <table className="w-full table-fixed text-left">
        <thead>
          <tr className="border-b border-border-light bg-bg-base/60 text-[10.5px] font-bold uppercase tracking-wide text-text-muted">
            <Th className="w-12 text-center">#</Th>
            <Th className="w-[34%]">Devotee</Th>
            <Th className="w-[16%]">Status</Th>
            <Th className="w-[9%]">Age</Th>
            <Th className="w-[13%]">Relation</Th>
            <Th className="w-[18%]">Area</Th>
            <Th className="w-[100px] text-right">Contact</Th>
          </tr>
        </thead>
        <tbody>
          {list.map((d, i) => {
            const age = ageOf(d.dob);
            const bi = birthdayInfo(d.dob);
            const soon = bi && bi.daysUntil <= 7;
            return (
              <tr key={d.id} className="group border-b border-border-light/70 transition-colors last:border-0 hover:bg-surface-hover"
                data-longpress onContextMenu={longPressActions(() => devoteeActions({ d, mob: d.mobile || d.whatsapp, wa: d.whatsapp || d.mobile, onOpen, icons: { User, Phone, MessageCircle, Copy } }))}>
                <td className="px-3 py-2 text-center text-[12px] font-medium text-text-muted">{i + 1}</td>
                <td className="px-3 py-2">
                  <button onClick={() => onOpen(d)} className="flex w-full items-center gap-2.5 text-left">
                    <Avatar id={d.id} name={d.name} size="h-8 w-8 text-[11px]" />
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="truncate text-[13px] font-semibold text-text-main group-hover:text-primary">{shortName(d)}</span>
                      {isPriority(d) && <PriorityBadge />}
                      {isSwayamSevak(d) && <SwayamSevakBadge />}
                      {soon && <b className="text-[11px] font-semibold text-violet-600">🎂</b>}
                    </span>
                  </button>
                </td>
                <td className="px-3 py-2"><ReachBadge k={reachKeyOf(d)} /></td>
                <td className="px-3 py-2 text-[12.5px] text-text-muted">{age != null ? `${age} yrs` : '—'}</td>
                <td className="truncate px-3 py-2 text-[12.5px] text-text-muted">{d.relation && d.relation !== 'Self' ? d.relation : '—'}</td>
                <td className="truncate px-3 py-2 text-[12.5px] text-text-muted">{d.area || '—'}</td>
                <td className="px-3 py-2"><div className="flex justify-end"><ContactButtons d={d} small waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} /></div></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function BasicDevoteesPage({ user, openDevoteeId, onClearOpenDevotee, onSetUiMode, onNavigate }) {
  const ui = useUiDensity();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick(t => t + 1);
    window.addEventListener('ac-data-refreshed', on);
    return () => window.removeEventListener('ac-data-refreshed', on);
  }, []);

  const mine = useMemo(() => {
    const seen = new Set();
    const all = dataService.getDevotees().filter(d => (seen.has(d.id) ? false : (seen.add(d.id), true)));
    return scopeDevotees(user, all).filter(d => !d.status || d.status === 'Active');
  }, [user, tick]);

  const [q, setQ] = useState('');
  const [reach, setReach] = useState('all');
  const [tagFilter, setTagFilter] = useState(null); // null | 'ambrish' | 'karyakarta' | 'swayam-sevak'
  const [view, setView] = useState('people');
  const [area, setArea] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [openFam, setOpenFam] = useState(() => new Set());
  const [profileId, setProfileId] = useState(openDevoteeId || null);
  useEffect(() => { if (openDevoteeId) { setProfileId(openDevoteeId); onClearOpenDevotee?.(); } }, [openDevoteeId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setLimit(PAGE); }, [q, reach, view, area, tagFilter]);

  // Reach counts — the heart of the dashboard.
  // total / families / ambrish count Regular + Sadbhav only (not darshan-only).
  const counts = useMemo(() => reachCounts(mine), [mine]);
  const reachedPct = useMemo(() => {
    const reg = counts.fam?.['reach-active'] || 0, sad = counts.fam?.sadbhav || 0;
    const dar = counts.fam?.['reach-unknown'] || 0, none = counts.fam?.none || 0;
    const t = reg + sad + dar + none; return t ? Math.round(((reg + sad) / t) * 100) : 0;
  }, [counts]);
  const homeDateLine = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  // Each family's group (its highest reach) — used by the 🏠 Families view so a
  // family appears under exactly one card, matching the card counts.
  const famKey = useMemo(() => familyReachMap(mine), [mine]);

  // Everyone matching the reach chip + search (every filter except area).
  const beforeArea = useMemo(() => {
    const t = norm(q).trim();
    const digits = t.replace(/\D/g, '');
    const tagPred = tagFilter ? TAG_FILTERS[tagFilter]?.pred : null;
    return mine.filter(d => {
      if (tagPred) {
        // A hero-tile tag filter (Ambrish / Karyakarta / Swayam Sevak) is its own
        // axis — show every matching devotee in this sevak's group, regardless of reach.
        if (!tagPred(d)) return false;
      } else {
        // "All" = Regular + Sadbhav; but a search under "All" looks through everyone,
        // so a darshan-only devotee can still be found by name.
        const sel = reach === 'all' && t ? 'everyone' : reach;
        if (view === 'families' ? !passesKey(famKey.get(d.familyId || d.id) ?? '', sel) : !passesGroup(d, sel)) return false;
      }
      if (!t) return true;
      return norm(d.name).includes(t) || norm(d.area).includes(t) || norm(d.id).includes(t)
        || (digits.length >= 3 && (String(d.mobile || '').includes(digits) || String(d.whatsapp || '').includes(digits)));
    });
  }, [mine, q, reach, view, famKey, tagFilter]);

  // Area pills follow the other filters: only areas (and counts) of the people
  // currently matching — e.g. pick "Distant" and you see the Distant devotees' areas.
  // Counts follow the 👤/🏠 toggle: people in People view, families in Families view.
  const areas = useMemo(() => {
    const m = new Map();
    beforeArea.forEach(d => {
      const k = String(d.area || '').trim(); if (!k) return;
      if (!m.has(k)) m.set(k, new Set());
      m.get(k).add(view === 'families' ? (d.familyId || d.id) : d.id);
    });
    return [...m.entries()].map(([a, set]) => [a, set.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [beforeArea, view]);
  const allAreasCount = useMemo(() => (view === 'families' ? new Set(beforeArea.map(d => d.familyId || d.id)).size : beforeArea.length), [beforeArea, view]);
  // A picked area that no longer has anyone in it resets to "All areas".
  useEffect(() => { if (area && !areas.some(([a]) => a === area)) setArea(''); }, [areas, area]);

  const filtered = useMemo(() => beforeArea
    .filter(d => !area || String(d.area || '').trim() === area)
    .sort((a, b) => String(a.name).localeCompare(String(b.name))), [beforeArea, area]);

  const families = useMemo(() => {
    if (view !== 'families') return [];
    const allById = {};
    mine.forEach(d => { const k = d.familyId || d.id; (allById[k] = allById[k] || []).push(d); });
    const keys = [...new Set(filtered.map(d => d.familyId || d.id))];
    return keys.map(k => {
      const members = (allById[k] || []).sort((a, b) => (a.type === 'Primary' ? 0 : 1) - (b.type === 'Primary' ? 0 : 1));
      return { id: k, head: members[0], members };
    }).sort((a, b) => String(a.head?.name).localeCompare(String(b.head?.name)));
  }, [view, filtered, mine]);

  const open = (d) => setProfileId(d.id);
  const priorityList = useMemo(() => mine.filter(isPriority).sort((a, b) => String(a.name).localeCompare(String(b.name))), [mine]);
  const shown = view === 'families' ? families.slice(0, limit) : filtered.slice(0, limit);
  const totalShown = view === 'families' ? families.length : filtered.length;
  const scrollToList = () => setTimeout(() => document.getElementById('basic-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  const pickReach = (k) => {
    setTagFilter(null);
    setReach(prev => (prev === k ? 'all' : k));
    scrollToList();
  };
  // Dashboard cards count FAMILIES → open that group in the 🏠 Families view.
  const pickReachFamilies = (k) => {
    setTagFilter(null);
    setReach(k); setView('families'); setArea('');
    scrollToList();
  };
  // Hero stat tiles → show that group's list, scoped to this sevak's devotees.
  const openAllDevotees = () => { setTagFilter(null); setReach('all'); setView('people'); setArea(''); scrollToList(); };
  const openFamilies = () => { setTagFilter(null); setReach('all'); setView('families'); setArea(''); scrollToList(); };
  const openTag = (tf) => { setTagFilter(tf); setView('people'); setReach('all'); setArea(''); scrollToList(); };
  // Total Devotees card → that reach tier as a devotee list / families view.
  const openDevB = (k) => { setTagFilter(null); setReach(k === 'all' ? 'all' : k); setView('people'); setArea(''); scrollToList(); };
  const openFamB = (k) => { setTagFilter(null); setReach(k === 'all' ? 'all' : k); setView('families'); setArea(''); scrollToList(); };
  // Seva-role tiles → that tag's list.
  const openHomeCount = (kind) => {
    if (kind === 'karyakarta') return openTag('karyakarta');
    if (kind === 'swayam') return openTag('swayam-sevak');
    if (kind === 'ambrish') return openTag('ambrish');
  };
  const kkCount = mine.filter(d => (d.tags || []).includes('karyakarta')).length;
  const ssCount = mine.filter(isSwayamSevak).length;
  const coordWa = `🙏 Jay Swaminarayan ${COORDINATOR.name}! I am ${user?.name || ''}. There are some devotees in my list whom I don't know personally yet. Please help me get in touch with them so I can meet them. 🙏`;
  const isCoordinator = String(user?.mobile || '').replace(/\D/g, '').slice(-10) === COORDINATOR.mobile;
  // Yuva seva section starts collapsed and joins the shared expand/collapse-all.
  const [yuvaOpen, setYuvaOpen] = useCollapsible(false);

  return (
    <div className={`mx-auto w-full ${ui.wrap} px-3 pt-3 sm:px-6 sm:pt-5`}>
      {/* Global search — find any devotee (name, mobile, area, family), event or vato directly */}
      <button onClick={() => window.dispatchEvent(new Event('ac-open-search'))}
        className="mb-3 flex w-full items-center gap-3 rounded-xl border border-border-light bg-surface px-4 py-3 text-left shadow-xs transition-colors hover:border-primary/40">
        <Search className="h-5 w-5 shrink-0 text-text-muted" />
        <span className="truncate text-[13px] text-text-muted">Search devotees, mobile, area, events…</span>
      </button>
      <div>
        <h1 className="font-display text-xl font-black tracking-tight text-text-main sm:text-2xl">
          Jai Swaminarayan, <span className="text-primary">{firstName(user?.name) || 'Sevak'}</span> 🙏
        </h1>
        <p className="mt-1 text-[13px] font-semibold text-text-muted">{homeDateLine} · your <button onClick={() => openDevB('all')} className="font-black text-primary underline decoration-primary/40 decoration-2 underline-offset-2 active:opacity-70">{counts.total}</button> devotees · <button onClick={() => openFamB('all')} className="font-black text-primary underline decoration-primary/40 decoration-2 underline-offset-2 active:opacity-70">{counts.families}</button> families</p>
      </div>
      {/* Samaiyo countdown — Home page only. */}
      <SamaiyoCountdown className="mt-4" />
      {/* Seats reserved for Amrut Mahotsav (bus) — hidden until the event exists. */}
      <AmrutSeats className="mt-4" onOpen={() => onNavigate?.('bus')} />
      {mine.length > 0 && (
        /* Part 1 — Total Devotees (Regular + Sadbhav) with families. */
        <TotalDevoteesCard className="mt-4" counts={counts} onDev={openDevB} onFam={openFamB} />
      )}

      {!mine.length ? (
        <Card className="mt-4 p-8 text-center">
          <p className="text-4xl">🙏</p>
          <h2 className="mt-3 text-[14px] font-semibold text-text-main">No devotees are assigned to you yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">Devotees appear here when you are set as their follow-up karyakarta. Please contact {COORDINATOR.name}.</p>
          {onSetUiMode && <button onClick={() => onSetUiMode('advanced')} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-hover"><Settings2 className="h-3.5 w-3.5" /> Open Advanced view</button>}
        </Card>
      ) : (<>
        {/* Part 2 — Ambrish / Karyakarta / Swayam Sevak. */}
        <HomeRoles className="mt-4" counts={counts} karyakarta={kkCount} swayam={ssCount} onPick={openHomeCount} />
        {/* Who is going for Bal Sabha seva next Sunday. */}
        <BalSabhaNextSunday className="mt-4" onOpen={() => onNavigate?.('bal-sabha')} />
        {/* My own last Swadhyay + last Seva — Home page only. */}
        <MyActivity className="mt-4" user={user} onOpenSwadhyay={() => onNavigate?.('swadhyay')} onOpenSeva={() => onNavigate?.('calendar')} />
        {/* Today's birthdays — Home page only. */}
        <TodaysBirthdays className="mt-4" list={mine} onOpen={open} />
        {/* Recently added devotees (last 5). */}
        <RecentlyAdded className="mt-4" list={mine} onOpen={open} />

        {/* Smart accordion control for the collapsible sections below. */}
        <ExpandCollapseAll className="mt-4" />

        {/* ── Priority follow-up (Rakeshbhai / Ashishbhai references) ───── */}
        <PriorityCard className="mt-4" list={priorityList} onOpen={open} />

        {/* ── Swayam Sevaks: devotees who can help this karyakarta in seva ── */}
        <div id="swayam-card" className="scroll-mt-20" />
        <SwayamSevakCard className="mt-4" list={mine.filter(isSwayamSevak).sort((a, b) => String(a.name).localeCompare(String(b.name)))} onOpen={open} />

        {/* ── Yuva seva message ──────────────────────────────────────────
            No Sadbhav families → no "give a personal touch / follow up" ask.
            Only the get-introduced line remains (hidden for the coordinator). */}
        {((counts.fam?.sadbhav || 0) > 0 || !isCoordinator) && (
        <Card className="mt-4 overflow-hidden">
          <button type="button" onClick={() => setYuvaOpen((o) => !o)} aria-expanded={yuvaOpen}
            className="flex w-full items-center gap-4 p-5 text-left">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-orange-50 text-primary dark:bg-orange-500/15"><Target className="h-4.5 w-4.5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Your yuva seva</p>
              <h2 className="text-[14px] font-semibold leading-snug text-text-main">
                {(counts.fam?.sadbhav || 0) > 0
                  ? <>{counts.fam.sadbhav} Sadbhav {counts.fam.sadbhav === 1 ? 'family needs' : 'families need'} your personal touch 🙏</>
                  : <>Keep your families close 🙏</>}
              </h2>
            </div>
            <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${yuvaOpen ? 'rotate-180' : ''}`} />
          </button>
          {yuvaOpen && (
          <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-center">
            <div className="hidden h-9 w-9 shrink-0 sm:block" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <ul className="mt-0 space-y-1.5 text-[12.5px] text-text-main">
                {(counts.fam?.sadbhav || 0) > 0 && <li><span>Contact your <b>Sadbhav</b> families ({counts.fam?.['reach-moderate'] || 0} at 75%, {counts.fam?.['reach-50'] || 0} at 50%) more often. Call them, meet them, and give them a personal touch.</span></li>}
                {!isCoordinator && <li><span>Don't know a devotee yet? Contact <b>{COORDINATOR.name}</b>, get introduced, and <b>meet them personally</b>.</span></li>}
                <li className="font-semibold text-primary">Every devotee you bring closer is your yuva seva.</li>
              </ul>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-52">
              {(counts.fam?.sadbhav || 0) > 0 && <button onClick={() => pickReachFamilies('sadbhav')}
                className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-4 py-2.5 text-[12.5px] font-semibold text-white hover:bg-primary-hover">
                <Target className="h-3.5 w-3.5" /> Show them <ChevronRight className="h-3.5 w-3.5" />
              </button>}
              {!isCoordinator && (
                <div className="flex gap-2">
                  <a href={`tel:${COORDINATOR.mobile}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-light bg-surface px-3 py-2.5 text-xs font-semibold text-sky-600 hover:border-sky-300">
                    <PhoneCall className="h-4 w-4" /> Call {COORDINATOR.name}
                  </a>
                  <a href={`https://wa.me/91${COORDINATOR.mobile}?text=${encodeURIComponent(coordWa)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${COORDINATOR.name}`}
                    className="grid w-11 place-items-center rounded-lg border border-border-light bg-surface text-emerald-600 hover:border-emerald-300">
                    <MessageCircle className="h-4 w-4" />
                  </a>
                </div>
              )}
            </div>
          </div>
          )}
        </Card>
        )}

        {/* ── List ─────────────────────────────────────────────────────── */}
        <div id="basic-list" className="scroll-mt-2" />
        {tagFilter && (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-primary/30 bg-orange-50 px-3 py-2 dark:bg-orange-500/10">
            <span className="text-[12.5px] font-semibold text-primary">Showing {TAG_FILTERS[tagFilter].label} in your group · {totalShown}</span>
            <button onClick={() => setTagFilter(null)} className="text-[12px] font-semibold text-text-muted underline hover:text-text-main">Clear</button>
          </div>
        )}
        <div className="sticky top-0 z-10 -mx-3 mt-5 space-y-2.5 bg-bg-base/95 px-3 pb-3 pt-2 backdrop-blur sm:mx-0 sm:px-0">
          <div className="flex gap-2">
            <div className="min-w-0 flex-1"><SearchBox value={q} onChange={setQ} placeholder="Search name, mobile or area" /></div>
          </div>
          {/* Groww-style underline tabs: People | Families */}
          <div className="flex gap-5 border-b border-border-light">
            {[['people', 'People', User], ['families', 'Families', Home]].map(([id, label, Ic]) => (
              <button key={id} onClick={() => { setTagFilter(null); setView(id); }} aria-pressed={view === id}
                className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-2 text-[12.5px] ${view === id ? 'border-primary font-semibold text-text-main' : 'border-transparent text-text-muted hover:text-text-main'}`}>
                <Ic className="h-3.5 w-3.5" />{label}
              </button>
            ))}
          </div>
          <Chips value={reach === 'sadbhav' || SADBHAV_KEYS.includes(reach) ? 'sadbhav' : reach} onChange={(k) => { setTagFilter(null); setReach(k); }} items={[
            ['all', 'All', counts.total, LayoutList],
            ['reach-active', 'Regular', counts['reach-active'], BadgeCheck],
            ['sadbhav', 'Sadbhav', counts.sadbhav, Sun],
            ...(reach === 'reach-unknown' ? [['reach-unknown', 'Darshan only', counts['reach-unknown'], Eye]] : []),
            ...(reach === 'none' ? [['none', 'Not rated', counts.none, CircleHelp]] : []),
          ]} />
          {/* Sadbhav picked → split into 75% / 50% */}
          {(reach === 'sadbhav' || SADBHAV_KEYS.includes(reach)) && (
            <div className="flex items-center gap-1.5 pl-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Sun className="h-3 w-3" />Sadbhav:</span>
              {[['sadbhav', 'Both', counts.sadbhav, Sun], ['reach-moderate', '75% · more', counts['reach-moderate'], Sun], ['reach-50', '50% · less', counts['reach-50'], CloudSun]].map(([id, label, n, Ic]) => (
                <button key={id} onClick={() => { setTagFilter(null); setReach(id); }} aria-pressed={reach === id}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium ${reach === id ? 'border-primary bg-orange-50 text-primary dark:bg-orange-500/15' : 'border-border-light bg-surface text-text-muted'}`}>
                  <Ic className="h-3 w-3" />{label} <span className="opacity-70">{n}</span>
                </button>
              ))}
            </div>
          )}
          {areas.length > 0 && (
            <div className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0 [scrollbar-width:none]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-text-muted" />
              {[['', `All areas ${allAreasCount}`], ...areas.map(([a, n]) => [a, `${a} ${n}`])].map(([id, label]) => (
                <button key={id || 'all'} onClick={() => setArea(id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${area === id ? 'bg-primary/10 text-primary font-bold' : 'text-text-muted hover:text-text-main'}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="mb-2 px-1 text-xs font-semibold text-text-muted">
          {REACH_BY[reach] ? `${REACH_BY[reach].emoji} ${REACH_BY[reach].name} — ${REACH_BY[reach].sub}` : reach === 'sadbhav' ? '🧡 Sadbhav (75% + 50%) — call and meet them' : reach === 'none' ? 'Not rated yet' : q.trim() ? 'Search results' : 'Regular + Sadbhav'}
          {' · '}{totalShown} {view === 'families' ? 'families' : 'people'}
        </p>

        {!totalShown ? (
          <Card className="p-10 text-center"><SearchX className="mx-auto h-8 w-8 text-text-muted" /><p className="mt-2 text-sm font-semibold text-text-muted">No one matches.</p></Card>
        ) : view === 'families' ? (
          <div className={ui.listGap}>
            {shown.map(f => {
              const isOpen = openFam.has(f.id);
              return (
                <Card key={f.id} className="px-4">
                  <button onClick={() => setOpenFam(prev => { const n = new Set(prev); n.has(f.id) ? n.delete(f.id) : n.add(f.id); return n; })}
                    className="flex w-full items-center gap-2.5 py-2 text-left">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-orange-50 text-primary dark:bg-orange-500/15"><Home className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-semibold leading-snug text-text-main">{shortName(f.head)}</span>
                      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-tight text-text-muted">
                        {[...new Set(f.members.map(m => reachKeyOf(m)))].slice(0, 3).map(k => <ReachBadge key={k || 'none'} k={k} />)}
                        <span>{f.members.length} {f.members.length === 1 ? 'member' : 'members'}{f.head?.area ? ` · ${f.head.area}` : ''}</span>
                      </span>
                    </span>
                    
                    <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <div className="divide-y divide-border-light border-t border-border-light">{f.members.map(m => <PersonRow key={m.id} d={m} onOpen={open} compact />)}</div>}
                </Card>
              );
            })}
          </div>
        ) : (
          <>
            <PersonTable list={shown} onOpen={open} />
            <Card className="divide-y divide-border-light px-4 md:hidden">{shown.map(d => <PersonRow key={d.id} d={d} onOpen={open} />)}</Card>
          </>
        )}

        {totalShown > limit && (
          <button onClick={() => setLimit(l => l + PAGE)}
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-border-light bg-surface py-2.5 text-[12.5px] font-medium text-text-main hover:border-primary">
            Show more <span className="text-text-muted">({totalShown - limit} left)</span> <ChevronRight className="h-4 w-4" />
          </button>
        )}
        <p className="py-6 text-center text-[11px] text-text-muted">
          Tap a name for the full profile.{isScopedUser(user) ? ' Showing only the families you look after.' : ''} Other modules are in Advanced view.
        </p>
      </>)}

      {profileId && (
        <Suspense fallback={null}>
          <DevoteesPage key={profileId} user={user} openDevoteeId={profileId} onClearOpenDevotee={() => {}} onProfileClosed={() => setProfileId(null)} profileOnly />
        </Suspense>
      )}
    </div>
  );
}
