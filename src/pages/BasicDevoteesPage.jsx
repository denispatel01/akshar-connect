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
function PersonRow({ d, onOpen, compact = false, index }) {
  const age = ageOf(d.dob);
  const bi = birthdayInfo(d.dob);
  const soon = bi && bi.daysUntil <= 7;
  const rk = reachKeyOf(d);
  const kk = kkInitials(d.followupKaryakarta);
  const sub = [age != null ? `${age} yrs` : null, d.relation && d.relation !== 'Self' ? d.relation : null, d.area || null].filter(Boolean).join(' · ');
  return (
    <div className="flex items-center gap-2 py-2" data-longpress
      onContextMenu={longPressActions(() => devoteeActions({ d, mob: d.mobile || d.whatsapp, wa: d.whatsapp || d.mobile, onOpen, icons: { User, Phone, MessageCircle, Copy } }))}>
      {index != null
        ? <span className="w-6 shrink-0 text-right text-[12px] font-bold tabular-nums text-text-muted" title={rk ? REACH_BY[rk]?.name : 'Not rated'}>{index}</span>
        : <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: REACH_DOT[rk] || '#CBD5E1' }} title={rk ? REACH_BY[rk]?.name : 'Not rated'} />}
      <button onClick={() => onOpen(d)} className="flex min-w-0 flex-1 flex-col items-start text-left">
        <span className="flex w-full items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold leading-snug text-text-main">{shortName(d)}</span>
          {isPriority(d) && <PriorityBadge />}
          {isSwayamSevak(d) && <span title="Swayam Sevak" className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-md bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-300"><Handshake className="h-3 w-3" /></span>}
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
  // Reach-chip counts follow the active tab: FAMILY counts on Families, devotee
  // counts on People — so "All" shows families, not devotees, in the Families tab.
  const rcount = (k) => {
    if (view === 'families') {
      const f = counts.fam || {};
      return k === 'all' ? counts.families : k === 'sadbhav' ? (f.sadbhav || 0) : (f[k] || 0);
    }
    return k === 'all' ? counts.total : k === 'sadbhav' ? counts.sadbhav : (counts[k] || 0);
  };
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
  // One compact summary tile (icon top-left, count top-right, label below).
  const SummaryTile = ([label, n, Ic, onClick, tone = 'primary']) => (
    <button key={label} onClick={onClick}
      className="flex h-full flex-col gap-1.5 rounded-xl border border-border-light bg-surface px-2.5 py-2 text-left shadow-xs transition-colors hover:border-primary/40 active:scale-[.98]">
      <span className="flex w-full items-center justify-between">
        <span className={`grid h-7 w-7 place-items-center rounded-lg ${tone === 'green' ? 'bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400' : tone === 'amber' ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400' : tone === 'sky' ? 'bg-sky-100 text-sky-600 dark:bg-sky-900/40 dark:text-sky-400' : tone === 'violet' ? 'bg-violet-100 text-violet-600 dark:bg-violet-900/40 dark:text-violet-400' : 'bg-primary/10 text-primary'}`}><Ic className="h-3.5 w-3.5" /></span>
        <span className="text-[17px] font-bold tabular-nums text-text-main">{n}</span>
      </span>
      <span className="text-[10.5px] font-semibold leading-tight text-text-muted">{label}</span>
    </button>
  );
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
      {/* Basic view is ONLY the devotees list — all dashboard cards live in the
          Advanced (staff) Home. */}
      {!mine.length ? (
        <Card className="mt-4 p-8 text-center">
          <p className="text-4xl">🙏</p>
          <h2 className="mt-3 text-[14px] font-semibold text-text-main">No devotees are assigned to you yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">Devotees appear here when you are set as their follow-up karyakarta. Please contact {COORDINATOR.name}.</p>
          {onSetUiMode && <button onClick={() => onSetUiMode('advanced')} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-hover"><Settings2 className="h-3.5 w-3.5" /> Open Advanced view</button>}
        </Card>
      ) : (<>
        {/* Quick totals for this sevak's own group — tap any tile to filter the list.
            Row 1: family bifurcation (Total · Regular · Sadbhav). Row 2: seva roles. */}
        <button onClick={openFamilies}
          className="mb-2 flex w-full items-center gap-3 rounded-xl border border-border-light bg-surface px-3.5 py-3 text-left shadow-xs transition-colors hover:border-primary/40 active:scale-[.99]">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Home className="h-5 w-5" /></span>
          <span className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted">Total Families</span>
            <span className="text-[22px] font-extrabold leading-none tabular-nums text-text-main">{counts.families}</span>
          </span>
          <span className="ml-auto flex items-center gap-3.5 pr-0.5 text-right">
            <span>
              <span className="flex items-center justify-end gap-1 text-[11px] font-semibold text-green-600 dark:text-green-400"><BadgeCheck className="h-3 w-3" />Regular</span>
              <span className="text-[16px] font-bold tabular-nums text-text-main">{counts.fam?.['reach-active'] || 0}</span>
            </span>
            <span className="h-8 w-px bg-border-light" />
            <span>
              <span className="flex items-center justify-end gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400"><Sun className="h-3 w-3" />Sadbhav</span>
              <span className="text-[16px] font-bold tabular-nums text-text-main">{counts.fam?.sadbhav || 0}</span>
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" />
        </button>
        <div className="mb-3 grid grid-cols-3 gap-2">
          {[
            ['Ambrish', counts.ambrish, Sparkles, () => openTag('ambrish'), 'sky'],
            ['Karyakarta', kkCount, UserCheck, () => openTag('karyakarta'), 'primary'],
            ['Swayam Sevak', ssCount, Handshake, () => openTag('swayam-sevak'), 'violet'],
          ].map(SummaryTile)}
        </div>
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
          {/* Groww-style underline tabs: Devotees | Families */}
          <div className="flex gap-5 border-b border-border-light">
            {[['people', 'Devotees', User], ['families', 'Families', Home]].map(([id, label, Ic]) => (
              <button key={id} onClick={() => { setTagFilter(null); setView(id); }} aria-pressed={view === id}
                className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-2 text-[12.5px] ${view === id ? 'border-primary font-semibold text-text-main' : 'border-transparent text-text-muted hover:text-text-main'}`}>
                <Ic className="h-3.5 w-3.5" />{label}
              </button>
            ))}
          </div>
          <Chips value={reach === 'sadbhav' || SADBHAV_KEYS.includes(reach) ? 'sadbhav' : reach} onChange={(k) => { setTagFilter(null); setReach(k); }} items={[
            ['all', 'All', rcount('all'), LayoutList],
            ['reach-active', 'Regular', rcount('reach-active'), BadgeCheck],
            ['sadbhav', 'Sadbhav', rcount('sadbhav'), Sun],
            ...(reach === 'none' ? [['none', 'Not rated', rcount('none'), CircleHelp]] : []),
          ]} />
          {/* Darshan-only is kept SEPARATE and clearly flagged as NOT part of "All"
              (All = Regular + Sadbhav). Tap it to reveal those devotees/families. */}
          {rcount('reach-unknown') > 0 && (() => {
            const on = reach === 'reach-unknown';
            return (
              <div className="flex items-center gap-2 pl-0.5">
                <span className="shrink-0 text-[10.5px] font-semibold text-text-muted">Not in “All”:</span>
                <button onClick={() => { setTagFilter(null); setReach(on ? 'all' : 'reach-unknown'); }} aria-pressed={on}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-dashed px-2.5 py-1 text-[11.5px] font-medium transition-colors ${on ? 'border-slate-500 bg-slate-100 font-bold text-slate-700 dark:bg-slate-500/20 dark:text-slate-200' : 'border-slate-300 bg-slate-50 text-slate-500 dark:border-slate-600 dark:bg-slate-800/40 dark:text-slate-300'}`}>
                  <Eye className="h-3 w-3" />Darshan only<b className="ml-0.5">{rcount('reach-unknown')}</b>
                </button>
                {on && <button onClick={() => { setTagFilter(null); setReach('all'); }} className="text-[11px] font-semibold text-text-muted underline">Back to All</button>}
              </div>
            );
          })()}
          {/* Sadbhav picked → split into 75% / 50% */}
          {(reach === 'sadbhav' || SADBHAV_KEYS.includes(reach)) && (
            <div className="flex items-center gap-1.5 pl-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Sun className="h-3 w-3" />Sadbhav:</span>
              {[['sadbhav', 'Both', rcount('sadbhav'), Sun], ['reach-moderate', '75% · more', rcount('reach-moderate'), Sun], ['reach-50', '50% · less', rcount('reach-50'), CloudSun]].map(([id, label, n, Ic]) => (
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

        <p className={`mb-2 px-1 text-xs font-semibold ${reach === 'reach-unknown' ? 'text-slate-500 dark:text-slate-300' : 'text-text-muted'}`}>
          {reach === 'reach-unknown' ? '👁️ Darshan only — NOT counted in “All” (All = Regular + Sadbhav)' : REACH_BY[reach] ? `${REACH_BY[reach].emoji} ${REACH_BY[reach].name} — ${REACH_BY[reach].sub}` : reach === 'sadbhav' ? '🧡 Sadbhav (75% + 50%) — call and meet them' : reach === 'none' ? 'Not rated yet' : q.trim() ? 'Search results' : 'Regular + Sadbhav'}
          {' · '}{totalShown} {view === 'families' ? 'families' : 'people'}
        </p>

        {!totalShown ? (
          <Card className="p-10 text-center"><SearchX className="mx-auto h-8 w-8 text-text-muted" /><p className="mt-2 text-sm font-semibold text-text-muted">No one matches.</p></Card>
        ) : view === 'families' ? (
          <div className={`${ui.listGap} lg:grid lg:grid-cols-2 lg:items-start lg:gap-3 lg:space-y-0`}>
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
            <Card className="divide-y divide-border-light px-4 md:hidden">{shown.map((d, i) => <PersonRow key={d.id} d={d} index={i + 1} onOpen={open} />)}</Card>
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
