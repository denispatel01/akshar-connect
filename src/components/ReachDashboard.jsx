import React, { useState, useEffect } from 'react';
import { shortName } from '../utils/names';
import { reachKeyOf } from '../context/ReachabilityFilter';
import { Avatar, ContactButtons, firstName } from './BasicUi';
import { Users, Home, Sparkles, UserCheck, BadgeCheck, Sun, CloudSun, Eye, CircleHelp, Star, HandHeart, MapPin, ChevronDown, ChevronUp, ChevronRight, Info, Handshake, Sprout, BarChart3, UserPlus, Cake, BookOpen, Clock, Bus, Baby } from 'lucide-react';
import { birthdayInfo, isBirthdayToday } from '../utils/birthdays';
import { dataService } from '../services/dataService';
import { balSabhaService } from '../services/balSabhaService';
import { busService } from '../services/busService';

// ─────────────────────────────────────────────────────────────────────────────
// Smart accordion: the Home sections (Priority follow-up, Swayam Sevak, Yuva
// seva) start collapsed and each header toggles its own body. A shared
// "Expand all / Collapse all" control broadcasts to every section through one
// window event, so one tap opens or closes them all — and tapping a single
// header still works on its own.
// ─────────────────────────────────────────────────────────────────────────────
const ACCORDION_EVT = 'ac-accordion-set';
export function useCollapsible(defaultOpen = false) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    const on = (e) => { if (e?.detail && typeof e.detail.open === 'boolean') setOpen(e.detail.open); };
    window.addEventListener(ACCORDION_EVT, on);
    return () => window.removeEventListener(ACCORDION_EVT, on);
  }, []);
  return [open, setOpen];
}
export function ExpandCollapseAll({ className = '' }) {
  const [allOpen, setAllOpen] = useState(false);
  const toggle = () => {
    const next = !allOpen;
    setAllOpen(next);
    window.dispatchEvent(new CustomEvent(ACCORDION_EVT, { detail: { open: next } }));
  };
  return (
    <div className={`flex justify-end ${className}`}>
      <button type="button" onClick={toggle}
        className="inline-flex items-center gap-1 rounded-lg border border-border-light bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-text-main">
        {allOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        {allOpen ? 'Collapse all' : 'Expand all'}
      </button>
    </div>
  );
}

// Icon for a hero stat by its label (devotees / families / ambrish / …).
const statIcon = (l) => /famil/i.test(l) ? Home : /ambrish/i.test(l) ? Sparkles : /swayam/i.test(l) ? HandHeart : /karyakarta|sevak/i.test(l) ? UserCheck : Users;

// ─────────────────────────────────────────────────────────────────────────────
// Reach dashboard pieces shared by Basic (My Devotees) and Advanced (Home):
// the hero with big numbers + distribution bar, the four reach cards, and the
// priority follow-up card. Calm, professional colours (flat brand orange hero,
// white cards with a small colour accent).
//   Regular (100%) · Sadbhav = 75% (more) + 50% (less) · Darshan only (10%)
//   Totals count Regular + Sadbhav only.
// ─────────────────────────────────────────────────────────────────────────────

export const REACH = [
  { key: 'reach-active', pct: '100%', name: 'Regular', sub: 'Comes to satsang regularly', emoji: '💚',
    dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', seg: 'bg-white', chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  { key: 'reach-moderate', pct: '75%', name: 'Sadbhav 75%', short: '75%', sub: 'More sadbhav, easy to reach', emoji: '💛',
    dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', seg: 'bg-white/75', chip: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  { key: 'reach-50', pct: '50%', name: 'Sadbhav 50%', short: '50%', sub: 'Less sadbhav, harder to reach', emoji: '🧡',
    dot: 'bg-orange-500', text: 'text-orange-600 dark:text-orange-400', seg: 'bg-white/50', chip: 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300' },
  { key: 'reach-unknown', pct: '10%', name: 'Darshan only', sub: 'Only for Prabodh Swamiji darshan in Surat', emoji: '🤍',
    dot: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400', seg: 'bg-white/25', chip: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
];
export const REACH_BY = Object.fromEntries(REACH.map(r => [r.key, r]));
// Personal touch is asked only for 75% and 50% devotees. 10% devotees are
// registered just for darshan, so sevaks are not asked to chase them.
export const NEEDS_TOUCH = ['reach-moderate', 'reach-50'];
// "Sadbhav" = 75% + 50% together. Totals (devotees / families / ambrish) count
// only Regular + Sadbhav — darshan-only (10%) and not-rated are left out.
export const SADBHAV_KEYS = NEEDS_TOUCH;
export const TOTAL_KEYS = ['reach-active', ...SADBHAV_KEYS];
export const isCounted = (d) => TOTAL_KEYS.includes(reachKeyOf(d));
export const isAmbrish = (d) => (d.tags || []).includes('ambrish') && !(d.tags || []).includes('sahradyi');
// Does devotee d pass a group/key filter ('all' = counted, 'sadbhav', a reach key, 'none', 'priority')?
// Each FAMILY belongs to exactly one group: its highest reach among members
// (Regular > 75% > 50% > darshan only > not rated), so family counts add up.
const FAMILY_RANK = ['reach-active', 'reach-moderate', 'reach-50', 'reach-unknown'];
export function familyReachMap(list) {
  const m = new Map();
  list.forEach(d => {
    const fk = d.familyId || d.id, k = reachKeyOf(d);
    const cur = m.get(fk), ri = FAMILY_RANK.indexOf(k), ci = FAMILY_RANK.indexOf(cur ?? '');
    if (cur === undefined || (ri >= 0 && (ci < 0 || ri < ci))) m.set(fk, k);
  });
  return m;
}
// Like passesGroup but for a reach key already decided (e.g. a family's key).
export const passesKey = (k, sel) => {
  if (sel === 'all') return TOTAL_KEYS.includes(k);
  if (sel === 'everyone') return true;
  if (sel === 'sadbhav') return SADBHAV_KEYS.includes(k);
  if (sel === 'none') return !REACH_BY[k];
  return k === sel;
};
export const passesGroup = (d, sel) => {
  const k = reachKeyOf(d);
  if (sel === 'all') return TOTAL_KEYS.includes(k);
  if (sel === 'everyone') return true;
  if (sel === 'sadbhav') return SADBHAV_KEYS.includes(k);
  if (sel === 'none') return !REACH_BY[k];
  if (sel === 'priority') return isPriority(d);
  return k === sel;
};

// Is this devotee a "Reference"-type (not Old / New)? The `oldNew` column is
// authoritative; a blank value falls back to Reference only when the record
// actually carries a reference. Matches bucketOldNew_ in DevoteesPage.
export const isReferenceType = (d) => {
  const s = String(d?.oldNew || '').trim().toLowerCase();
  if (s === 'old' || s === 'new') return false;
  if (s === 'reference') return true;
  return !!String(d?.reference || '').trim();
};
// Priority follow-up: Reference-type devotees introduced by Rakeshbhai (stored
// as "Rakeshkaka" / "Rakesh Kaka") or Ashishbhai. "Tarak Ashishbhai …" is someone
// else, so the reference must START with the name. Old/New devotees are never
// priority, even if a reference name happens to be on the record.
export const priorityBy = (d) => {
  if (!isReferenceType(d)) return '';
  const r = String(d?.reference || '').trim().toLowerCase();
  if (r.startsWith('rakesh')) return 'Rakeshbhai';
  if (r.startsWith('ashish')) return 'Ashishbhai';
  return '';
};
export const isPriority = (d) => !!priorityBy(d);
// Swayam Sevak: helps their karyakarta in seva — a future karyakarta.
export const isSwayamSevak = (d) => (d?.tags || []).includes('swayam-sevak');

// Counts per reach key (+ none, touch, priority, all) for a devotee list.
export function reachCounts(list) {
  const c = { all: list.length, none: 0, touch: 0, priority: 0, total: 0, sadbhav: 0, families: 0, ambrish: 0 };
  REACH.forEach(r => { c[r.key] = 0; });
  list.forEach(d => {
    const k = reachKeyOf(d);
    if (k in c) c[k]++; else c.none++;
    if (NEEDS_TOUCH.includes(k)) c.touch++;
    if (isPriority(d)) c.priority++;
    if (TOTAL_KEYS.includes(k)) { c.total++; if (isAmbrish(d)) c.ambrish++; }
  });
  c.sadbhav = c.touch;
  // Families: one group per family (its highest reach) → Regular + 75% + 50% = families.
  c.fam = { sadbhav: 0, none: 0 };
  REACH.forEach(r => { c.fam[r.key] = 0; });
  familyReachMap(list).forEach(k => { if (k in c.fam) c.fam[k]++; else c.fam.none++; });
  c.fam.sadbhav = c.fam['reach-moderate'] + c.fam['reach-50'];
  c.families = c.fam['reach-active'] + c.fam.sadbhav;
  return c;
}

export function ReachBadge({ k }) {
  const r = REACH_BY[k];
  if (!r) return <span className="shrink-0 rounded bg-slate-100 px-1.5 py-px text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-300">Not rated</span>;
  return <span className={`shrink-0 rounded px-1.5 py-px text-[10px] font-semibold ${r.chip}`}>{r.name}</span>;
}

export function PriorityBadge() {
  return <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-violet-50 px-1.5 py-px text-[10px] font-semibold text-violet-700 dark:bg-violet-950 dark:text-violet-300"><Star className="h-2.5 w-2.5" />Priority</span>;
}

export const greetingPart = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

// Hero: greeting, title, big stats [[value, label, onClick?], …], optional
// action, and a subtle reach distribution bar (white shades on brand orange).
export function ReachHero({ title, stats = [], counts, action, className = '' }) {
  // The hero derives its tints from the active theme's --accent, so it recolours
  // with every professional theme (and adapts to light/dark via --surface).
  const heroStyle = {
    background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 12%, var(--surface)), color-mix(in srgb, var(--accent) 22%, var(--surface)))',
    borderColor: 'color-mix(in srgb, var(--accent) 28%, var(--border-light))',
  };
  const tileStyle = {
    background: 'color-mix(in srgb, var(--accent) 7%, var(--surface))',
    borderColor: 'color-mix(in srgb, var(--accent) 18%, var(--border-light))',
  };
  return (
    <div style={heroStyle} className={`relative overflow-hidden rounded-2xl border p-5 sm:p-6 ${className}`}>
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11.5px] font-semibold text-text-muted">{greetingPart()} · Jay Swaminarayan 🙏</p>
          <h1 className="font-display text-lg font-bold tracking-tight text-text-main sm:text-xl">{title}</h1>
        </div>
        {action}
      </div>
      {stats.length > 0 && (
        <div className={`relative mt-4 grid gap-2.5 ${stats.length === 4 ? 'grid-cols-4' : stats.length > 4 ? 'grid-cols-3 sm:grid-cols-5' : 'grid-cols-3'} sm:max-w-3xl`}>
          {stats.map(([v, l, onClick]) => {
            const Tag = onClick ? 'button' : 'div';
            const Ic = statIcon(l);
            return (
              <Tag key={l} onClick={onClick} style={tileStyle} className={`group min-w-0 rounded-xl border px-3 py-2.5 text-left ${onClick ? 'transition-all hover:-translate-y-0.5 active:scale-95' : ''}`}>
                <span className="mb-2 grid h-7 w-7 place-items-center rounded-lg bg-white/70 text-primary dark:bg-white/10"><Ic className="h-[15px] w-[15px]" /></span>
                <p className="text-lg font-extrabold leading-none tracking-tight text-text-main sm:text-2xl">{v}</p>
                <p className="mt-1 text-[10.5px] font-semibold capitalize leading-tight text-text-muted">{l}</p>
              </Tag>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Category cards count FAMILIES only (simpler than devotees + families).
function GroupNums({ f, cls }) {
  return (
    <div className="mt-2">
      <p className="flex items-baseline gap-1"><span className={`text-2xl font-semibold leading-none ${cls}`}>{f ?? 0}</span><span className="text-[11px] text-text-muted">families</span></p>
    </div>
  );
}

// Two big cards — Regular and Sadbhav (with its 75% / 50% split) — plus a
// folded "More details" row for darshan-only and not-rated devotees.
// `active` = current selection; onPick(sel) with 'reach-active' | 'sadbhav' |
// 'reach-moderate' | 'reach-50' | 'reach-unknown' | 'none'.
export function ReachTiles({ counts, active, onPick, ofLabel = 'of your devotees', className = '' }) {
  const [more, setMore] = useState(false);
  const share = (n) => (counts.families ? Math.min(100, Math.round((n / counts.families) * 100)) : 0);
  const reg = REACH_BY['reach-active'];
  const sadOn = active === 'sadbhav' || SADBHAV_KEYS.includes(active);
  const card = (on, tint) => `rounded-2xl border p-3.5 text-left transition-all hover:border-primary hover:-translate-y-0.5 sm:p-4 ${tint} ${on ? 'border-primary ring-2 ring-primary/30' : ''}`;
  return (
    <div className={className}>
      <div className="grid grid-cols-2 gap-3">
        <button onClick={() => onPick?.('reach-active')} aria-pressed={active === 'reach-active'} className={card(active === 'reach-active', 'border-[#D3ECDD] bg-[#EEF8F2] dark:border-emerald-900 dark:bg-emerald-950/30')}>
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-[#16794C] dark:text-emerald-300"><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/80 dark:bg-emerald-500/15"><BadgeCheck className="h-4 w-4" /></span>Regular</span>
          <GroupNums f={counts.fam?.['reach-active']} cls="text-emerald-600 dark:text-emerald-400" />
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#D3ECDD] dark:bg-emerald-900"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${share(counts.fam?.['reach-active'] || 0)}%` }} /></div>
          <p className="mt-1.5 text-[10px] font-semibold text-text-muted">{share(counts.fam?.['reach-active'] || 0)}% of {ofLabel.replace(/^of /, '').replace('devotees', 'families')}</p>
        </button>
        <div role="button" tabIndex={0} onClick={() => onPick?.('sadbhav')} onKeyDown={(e) => e.key === 'Enter' && onPick?.('sadbhav')} aria-pressed={sadOn} className={`cursor-pointer ${card(sadOn, 'border-[#F8E0C8] bg-[#FFF5EB] dark:border-orange-900 dark:bg-orange-950/30')}`}>
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-[#B75B12] dark:text-orange-300"><span className="grid h-7 w-7 place-items-center rounded-lg bg-white/80 dark:bg-orange-500/15"><Sun className="h-4 w-4" /></span>Sadbhav</span>
          <GroupNums f={counts.fam?.sadbhav} cls="text-amber-600 dark:text-amber-400" />
        </div>
      </div>
      {(counts['reach-unknown'] > 0 || counts.none > 0) && (
        <div className="mt-2">
          <button onClick={() => setMore(m => !m)} className="w-full py-1.5 text-center text-[11px] font-bold text-text-muted hover:text-text-main">
            <span className="inline-flex items-center gap-1"><Info className="h-3 w-3" />{more ? 'Hide details' : 'More details'}{more ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}</span>
          </button>
          {more && (
            <div className="mt-1 divide-y divide-border-light rounded-xl border border-border-light bg-surface px-4">
              {counts['reach-unknown'] > 0 && (
                <button onClick={() => onPick?.('reach-unknown')} className="flex w-full items-center gap-3 py-3 text-left">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-gray-300"><Eye className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-text-main">Darshan only · {counts.fam?.['reach-unknown'] ?? 0} families</span>
                    <span className="block text-[11px] text-text-muted">Only for Prabodh Swamiji darshan in Surat — not counted in your total</span></span>
                  <span className="inline-flex items-center text-xs font-semibold text-primary">Show<ChevronRight className="h-3.5 w-3.5" /></span>
                </button>
              )}
              {counts.none > 0 && (
                <button onClick={() => onPick?.('none')} className="flex w-full items-center gap-3 py-3 text-left">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-gray-300"><CircleHelp className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-text-main">Not rated yet · {counts.none}</span>
                    <span className="block text-[11px] text-text-muted">No reach tag — not counted in your total</span></span>
                  <span className="inline-flex items-center text-xs font-semibold text-primary">Show<ChevronRight className="h-3.5 w-3.5" /></span>
                </button>
              )}
              <p className="py-2.5 text-[11px] text-text-muted">All registered: <b className="text-text-main">{counts.all}</b> ({counts.total} counted + {counts.all - counts.total} not counted)</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Akshar One Home — KPI stat cards + a donut reach ring, matching the mockup.
// ─────────────────────────────────────────────────────────────────────────────
const STAT_TONE = {
  saffron: 'bg-primary/10 text-primary',
  green:   'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400',
  red:     'text-red-500 bg-red-50 dark:bg-red-950/40 dark:text-red-400',
  amber:   'text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400',
  violet:  'text-violet-600 bg-violet-50 dark:bg-violet-950/40 dark:text-violet-400',
  sky:     'text-sky-600 bg-sky-50 dark:bg-sky-950/40 dark:text-sky-400',
};
export function StatCard({ icon: Icon, tone = 'saffron', value, label, delta, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`relative min-w-0 rounded-2xl border bg-surface p-4 text-left shadow-xs ${onClick ? 'border-primary/30 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-sm active:scale-[0.97]' : 'border-border-light'}`}>
      {onClick && <ChevronRight className="absolute right-2.5 top-2.5 h-4 w-4 text-primary/60" />}
      <span className={`mb-3 grid h-10 w-10 place-items-center rounded-xl ${STAT_TONE[tone] || STAT_TONE.saffron}`}><Icon className="h-5 w-5" strokeWidth={2.2} /></span>
      <p className="text-2xl font-black leading-none tracking-tight text-text-main">{value}</p>
      <p className="mt-1.5 text-[12px] font-semibold text-text-muted">{label}</p>
      {delta && <p className="mt-2 text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">{delta}</p>}
    </Tag>
  );
}

// ── Part 2: Seva-role tiles (Ambrish / Karyakarta / Swayam Sevak) ───────────
// Each shows a DEVOTEE count; `onPick(kind)` opens that group.
const ROLE_TILES = [
  { kind: 'ambrish',    label: 'Ambrish',      tone: 'sky',     icon: Sparkles },
  { kind: 'karyakarta', label: 'Karyakarta',   tone: 'saffron', icon: UserCheck },
  { kind: 'swayam',     label: 'Swayam Sevak', tone: 'violet',  icon: HandHeart },
];
export function HomeRoles({ counts, karyakarta = 0, swayam = 0, onPick, className = '' }) {
  const val = { ambrish: counts.ambrish || 0, karyakarta, swayam };
  return (
    <div className={`grid grid-cols-3 gap-3 ${className}`}>
      {ROLE_TILES.map((t) => (
        <StatCard key={t.kind} icon={t.icon} tone={t.tone}
          value={(val[t.kind]).toLocaleString('en-IN')} label={t.label}
          onClick={onPick ? () => onPick(t.kind) : undefined} />
      ))}
    </div>
  );
}

// Recently added devotees — the newest `limit` by createdOn, newest first.
// Those added within `newWithinDays` get a "New" pill.
export function RecentlyAdded({ list, onOpen, limit = 5, newWithinDays = 5, className = '' }) {
  const items = [...list]
    .map((d) => ({ d, t: Date.parse(d.createdOn || '') }))
    .filter((x) => !isNaN(x.t))
    .sort((a, b) => b.t - a.t)
    .slice(0, limit);
  if (items.length === 0) return null;
  const now = Date.now();
  const rel = (t) => { const days = Math.floor((now - t) / 864e5); return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`; };
  return (
    <div className={`rounded-2xl border border-border-light bg-surface p-4 shadow-xs sm:p-5 ${className}`}>
      <h3 className="mb-2 flex items-center gap-2 text-[15px] font-extrabold text-text-main"><UserPlus className="h-[18px] w-[18px] text-primary" />Recently added</h3>
      <div className="divide-y divide-border-light">
        {items.map(({ d, t }) => (
          <button key={d.id} onClick={() => onOpen?.(d)} className="flex w-full items-center gap-3 py-2.5 text-left">
            <Avatar id={d.id} name={d.name} size="h-9 w-9 text-[12px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-text-main">{d.name}</p>
              <p className="truncate text-[11.5px] text-text-muted">{[d.relation, d.area].filter(Boolean).join(' · ') || '—'}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {(now - t) <= newWithinDays * 864e5 && <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">New</span>}
              <span className="text-[11px] font-semibold text-text-muted">{rel(t)}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// Devotees whose birthday is TODAY — shown on the Home page only. A quick tap
// opens the profile; the WhatsApp button pre-fills a birthday wish.
export function TodaysBirthdays({ list, onOpen, className = '' }) {
  const today = (list || []).filter((d) => isBirthdayToday(d.dob));
  if (today.length === 0) return null;
  return (
    <div className={`overflow-hidden rounded-2xl border border-pink-100 bg-gradient-to-b from-pink-50/70 to-surface p-4 shadow-xs dark:border-pink-900/40 dark:from-pink-950/20 sm:p-5 ${className}`}>
      <h3 className="mb-2 flex items-center gap-2 text-[15px] font-extrabold text-text-main">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300"><Cake className="h-4 w-4" /></span>
        Today's Birthdays
        <span className="rounded-full bg-pink-100 px-1.5 py-0.5 text-[11px] font-bold text-pink-700 dark:bg-pink-500/15 dark:text-pink-300">{today.length}</span>
      </h3>
      <div className="divide-y divide-border-light">
        {today.map((d) => {
          const turning = birthdayInfo(d.dob)?.turning;
          return (
            <div key={d.id} className="flex items-center gap-3 py-2.5">
              <button onClick={() => onOpen?.(d)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <div className="relative shrink-0">
                  <Avatar id={d.id} name={d.name} size="h-9 w-9 text-[12px]" />
                  <span className="absolute -bottom-1 -right-1 text-xs">🎂</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-text-main">{shortName(d)}</p>
                  <p className="truncate text-[11.5px] font-semibold text-pink-600 dark:text-pink-300">{turning ? `Turns ${turning} today 🎉` : 'Birthday today 🎉'}</p>
                </div>
              </button>
              <ContactButtons d={d} small waText={`🎂 Happy Birthday ${firstName(d.name)}! Jai Swaminarayan 🙏`} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Live countdown to the next Samaiyo — Home page only. Target is in IST.
const SAMAIYO = { name: 'Amrut Mahotsav 2027 — Bhavnagar', when: '2027-01-10T00:00:00+05:30', dateLabel: '10 January 2027' };
export function SamaiyoCountdown({ className = '' }) {
  const target = new Date(SAMAIYO.when).getTime();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const diff = target - now;
  if (diff < -86400000) return null; // a day after the event, drop the card
  const past = diff <= 0;
  const d = Math.max(0, Math.floor(diff / 86400000));
  const h = Math.max(0, Math.floor((diff % 86400000) / 3600000));
  const m = Math.max(0, Math.floor((diff % 3600000) / 60000));
  const s = Math.max(0, Math.floor((diff % 60000) / 1000));
  const Unit = ({ v, l }) => (
    <div className="flex flex-1 flex-col items-center rounded-xl bg-white/15 py-2 backdrop-blur-sm">
      <b className="font-display text-2xl font-black leading-none tabular-nums sm:text-3xl">{String(v).padStart(2, '0')}</b>
      <span className="mt-1 text-[9.5px] font-bold uppercase tracking-wider text-white/80">{l}</span>
    </div>
  );
  return (
    <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-amber-500 p-5 text-white shadow-lg shadow-primary/25 ${className}`}>
      <div className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-10 -left-8 h-32 w-32 rounded-full bg-white/10" />
      <div className="relative">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-white/85">🚩 Samaiyo · {SAMAIYO.dateLabel}</p>
        <h3 className="mt-1 font-display text-lg font-black leading-tight sm:text-xl">{SAMAIYO.name}</h3>
        {past ? (
          <p className="mt-3 text-[15px] font-bold">The day is here — Jai Swaminarayan! 🎉</p>
        ) : (
          <div className="mt-4 flex items-stretch gap-2">
            <Unit v={d} l="Days" />
            <Unit v={h} l="Hours" />
            <Unit v={m} l="Min" />
            <Unit v={s} l="Sec" />
          </div>
        )}
      </div>
    </div>
  );
}

// ── My activity: the user's own last Swadhyay and last Seva — Home only. ──────
const fmtActDay = (d) => { try { return new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return d; } };
export function MyActivity({ user, onOpenSwadhyay, onOpenSeva, className = '' }) {
  const [sw, setSw] = useState(undefined);   // undefined = loading, null = none
  const [seva, setSeva] = useState(undefined);
  // Resolve the logged-in user's own devotee id.
  const devoteeId = React.useMemo(() => {
    try {
      const list = dataService.getDevotees?.() || [];
      const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
      const me = (user?.devoteeId && list.find((d) => d.id === user.devoteeId))
        || (user?.mobile && list.find((d) => last10(d.mobile) === last10(user.mobile)));
      return me?.id || user?.devoteeId || user?.mobile || '';
    } catch { return user?.devoteeId || ''; }
  }, [user]);

  useEffect(() => {
    let alive = true;
    if (!devoteeId) { setSw(null); setSeva(null); return () => { alive = false; }; }
    Promise.resolve(dataService.getMySwadhyay(devoteeId)).then((rows) => {
      if (!alive) return;
      const done = (rows || []).filter((r) => (+r.bhajanMin || 0) + (+r.listenMin || 0) + (+r.readMin || 0) > 0);
      done.sort((a, b) => String(b.date).localeCompare(String(a.date)));
      setSw(done[0] || null);
    }).catch(() => alive && setSw(null));
    Promise.resolve(dataService.getSevaForDevotee(devoteeId)).then((r) => {
      if (!alive) return;
      const done = ((r && r.done) || []).filter((s) => String(s.planned) !== '1');
      done.sort((a, b) => String(b.date + (b.fromTime || '')).localeCompare(String(a.date + (a.fromTime || ''))));
      setSeva(done[0] || null);
    }).catch(() => alive && setSeva(null));
    return () => { alive = false; };
  }, [devoteeId]);

  const swParts = sw ? [
    (+sw.bhajanMin || 0) > 0 && `Bhajan ${sw.bhajanMin}m`,
    (+sw.listenMin || 0) > 0 && `Shravan ${sw.listenMin}m`,
    (+sw.readMin || 0) > 0 && `Vanchan ${sw.readMin}m`,
  ].filter(Boolean).join(' · ') : '';

  const Tile = ({ icon: Icon, tint, label, onClick, done, children }) => (
    <button onClick={onClick} className="flex w-full items-start gap-3 rounded-xl border border-border-light bg-surface p-3 text-left transition active:scale-[0.99] hover:border-primary/40">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tint}`}><Icon className="h-[18px] w-[18px]" /></span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-text-main">{label}{done === false && <span className="rounded-full bg-amber-100 px-1.5 py-px text-[9.5px] font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">Not done</span>}</p>
        {children}
      </div>
      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
    </button>
  );

  return (
    <div className={`rounded-2xl border border-border-light bg-surface p-4 shadow-xs sm:p-5 ${className}`}>
      <h3 className="mb-3 flex items-center gap-2 text-[15px] font-extrabold text-text-main"><Clock className="h-[18px] w-[18px] text-primary" />My activity</h3>
      <div className="space-y-2.5">
        <Tile icon={BookOpen} tint="bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300" label="Last Swadhyay" onClick={onOpenSwadhyay} done={sw === undefined ? undefined : !!sw}>
          {sw === undefined
            ? <p className="mt-0.5 text-[11.5px] text-text-muted">Checking…</p>
            : sw
              ? <p className="mt-0.5 text-[11.5px] text-text-muted"><b className="font-bold text-text-main">{fmtActDay(sw.date)}</b>{sw.bhajanTime ? ` · ${sw.bhajanTime}` : ''}{swParts ? ` — ${swParts}` : ''}</p>
              : <p className="mt-0.5 text-[11.5px] font-semibold text-amber-600 dark:text-amber-400">Not done yet — tap to log your bhajan / shravan 🙏</p>}
        </Tile>
        <Tile icon={Handshake} tint="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" label="Last Seva" onClick={onOpenSeva} done={seva === undefined ? undefined : !!seva}>
          {seva === undefined
            ? <p className="mt-0.5 text-[11.5px] text-text-muted">Checking…</p>
            : seva
              ? <>
                  <p className="mt-0.5 truncate text-[11.5px] text-text-muted"><b className="font-bold text-text-main">{seva.category || seva.work || 'Seva'}</b>{seva.visitedName ? ` · ${seva.visitedName}` : ''}</p>
                  <p className="truncate text-[11px] text-text-muted">{fmtActDay(seva.date)}{seva.fromTime ? ` · ${seva.fromTime}` : ''}{seva.karyakartaName ? ` · by ${seva.karyakartaName}` : ''}</p>
                </>
              : <p className="mt-0.5 text-[11.5px] font-semibold text-amber-600 dark:text-amber-400">No seva logged yet — tap to add one</p>}
        </Tile>
      </div>
    </div>
  );
}

// ── Who is going for Bal Sabha seva next Sunday (12:00–1:00 PM) — Home only. ──
export function BalSabhaNextSunday({ onOpen, className = '' }) {
  const [plan, setPlan] = useState(undefined); // undefined = loading, null = none
  useEffect(() => {
    let alive = true;
    const read = () => {
      try {
        const plans = balSabhaService.getPlans({ futureOnly: true });
        const sun = plans.find((p) => p.date && new Date(String(p.date).slice(0, 10) + 'T00:00:00').getDay() === 0 && p.status !== 'cancelled');
        if (alive) setPlan(sun || null);
      } catch { if (alive) setPlan(null); }
    };
    try { balSabhaService.init(); } catch { /* ignore */ }
    read();
    const h = () => read();
    window.addEventListener('ac-bal-changed', h);
    return () => { alive = false; window.removeEventListener('ac-bal-changed', h); };
  }, []);
  const kk = plan && Array.isArray(plan.karyakartas) ? plan.karyakartas : [];
  return (
    <div className={`rounded-2xl border border-border-light bg-surface p-4 shadow-xs sm:p-5 ${className}`}>
      <button onClick={onOpen} className="flex w-full items-start gap-3 text-left">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><Baby className="h-[18px] w-[18px]" /></span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[15px] font-extrabold text-text-main">Bal Sabha Seva <ChevronRight className="h-4 w-4 text-text-muted" /></p>
          <p className="text-[11.5px] font-semibold text-text-muted">Next Sunday{plan ? ` · ${fmtActDay(plan.date)}` : ''} · 12:00–1:00 PM</p>
        </div>
      </button>
      <div className="mt-3">
        {plan === undefined ? <p className="text-[12px] text-text-muted">Checking…</p>
          : kk.length ? (
            <div className="flex flex-wrap gap-1.5">
              {kk.map((n) => <span key={n} className="inline-flex items-center gap-1 rounded-full bg-primary/[0.08] px-2 py-0.5 text-[11.5px] font-semibold text-primary"><UserCheck className="h-3 w-3" />{n}</span>)}
            </div>
          ) : plan ? <p className="text-[12px] font-semibold text-amber-600 dark:text-amber-400">No karyakarta assigned yet — tap to assign</p>
          : <p className="text-[12px] font-semibold text-amber-600 dark:text-amber-400">Next Sunday isn't scheduled yet — tap to add</p>}
        {plan && (plan.foodItem || plan.snacksSeva) && <p className="mt-2 text-[11px] text-text-muted">🍽️ {[plan.foodItem, plan.snacksSeva && `snacks: ${plan.snacksSeva}`].filter(Boolean).join(' · ')}</p>}
      </div>
    </div>
  );
}

// ── Seats reserved for the Amrut Mahotsav bus — Home only (hidden until an event
// whose title mentions Amrut / Mahotsav exists). ────────────────────────────
export function AmrutSeats({ onOpen, className = '' }) {
  const [seats, setSeats] = useState(undefined); // undefined=loading, null=no event
  const [bookings, setBookings] = useState(0);
  useEffect(() => {
    let alive = true;
    const read = () => {
      try {
        const ev = (busService.getEvents() || []).find((e) => /amrut|mahotsav/i.test(e.title));
        if (!ev) { if (alive) setSeats(null); return; }
        const st = busService.eventStats(ev.id);
        if (alive) { setSeats(st.people); setBookings(st.bookings); }
      } catch { if (alive) setSeats(null); }
    };
    try { busService.init?.(); } catch { /* ignore */ }
    try { busService.syncDown?.(); } catch { /* ignore */ }
    read();
    const h = () => read();
    window.addEventListener('ac-bus-synced', h);
    window.addEventListener('ac-bus-changed', h);
    return () => { alive = false; window.removeEventListener('ac-bus-synced', h); window.removeEventListener('ac-bus-changed', h); };
  }, []);
  if (seats === null) return null; // no Amrut Mahotsav bus event set up yet
  return (
    <button onClick={onOpen} className={`relative flex w-full items-center gap-4 overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/[0.08] to-surface p-4 text-left shadow-xs transition active:scale-[0.99] ${className}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Bus className="h-6 w-6" /></span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-2xl font-black leading-none text-text-main">{seats === undefined ? '—' : seats.toLocaleString('en-IN')}<span className="ml-1.5 text-[13px] font-bold text-text-muted">seats reserved</span></p>
        <p className="mt-1 text-[12px] font-semibold text-text-muted">Amrut Mahotsav · Bus Seva{seats !== undefined && bookings ? ` · ${bookings} bookings` : ''}</p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-primary/60" />
    </button>
  );
}

// A clickable "N devotees · M families" line — each number is a tappable pill so
// it clearly reads as interactive (not a static figure).
function DevFamLine({ dev, fam, onDev, onFam, className = '' }) {
  const Chip = ({ onClick, n, word }) => (
    <button onClick={onClick} className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/[0.06] px-2 py-0.5 text-primary transition active:scale-95">
      <b className="font-black">{(n).toLocaleString('en-IN')}</b><span className="font-semibold">{word}</span>
    </button>
  );
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11.5px] ${className}`}>
      <Chip onClick={onDev} n={dev} word="devotees" />
      <Chip onClick={onFam} n={fam} word="families" />
    </span>
  );
}

// ── Part 1: "Total Devotees" = Regular + Sadbhav, with families. Every number
// (total / regular / sadbhav × devotees / families) is clickable. ────────────
export function TotalDevoteesCard({ counts, onDev, onFam, className = '' }) {
  const regDev = counts['reach-active'] || 0;
  const sadDev = counts.sadbhav || 0;
  const regFam = counts.fam?.['reach-active'] || 0;
  const sadFam = counts.fam?.sadbhav || 0;
  const totDev = regDev + sadDev;
  const totFam = regFam + sadFam;
  const base = totFam || 1;
  const sadbhavPct = Math.round((sadFam / base) * 100);
  const regularPct = Math.round((regFam / base) * 100);
  const C = 2 * Math.PI * 50;
  const off = C - (sadbhavPct / 100) * C;
  const barw = (n) => Math.round((n / base) * 100);
  const Row = ({ label, dev, fam, color, rk, pct, pctClass }) => (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-[12.5px] font-semibold text-text-main">
        <span className="flex items-center gap-1.5">{label}<span className={`rounded-full px-1.5 py-px text-[10px] font-bold ${pctClass}`}>{pct}%</span></span>
        <DevFamLine dev={dev} fam={fam} onDev={() => onDev?.(rk)} onFam={() => onFam?.(rk)} />
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-bg-base"><div className={`h-full rounded-full ${color}`} style={{ width: `${barw(fam)}%` }} /></div>
    </div>
  );
  return (
    <div className={`rounded-2xl border border-border-light bg-surface p-4 shadow-xs sm:p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-text-main"><BadgeCheck className="h-[18px] w-[18px] text-primary" />Total Devotees</h3>
        <DevFamLine className="text-[12px]" dev={totDev} fam={totFam} onDev={() => onDev?.('all')} onFam={() => onFam?.('all')} />
      </div>
      <div className="flex items-center gap-5">
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 120 120" className="h-28 w-28 -rotate-90">
            <circle cx="60" cy="60" r="50" fill="none" stroke="var(--border-light)" strokeWidth="12" />
            <circle cx="60" cy="60" r="50" fill="none" stroke="var(--primary)" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={off} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <b className="text-2xl font-black leading-none text-text-main">{sadbhavPct}%</b>
            <span className="mt-0.5 text-[10px] font-bold text-text-muted">Sadbhav</span>
          </div>
        </div>
        <div className="flex-1 space-y-3">
          <Row label="Regular" dev={regDev} fam={regFam} color="bg-emerald-500" rk="reach-active" pct={regularPct} pctClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" />
          <Row label="Sadbhav" dev={sadDev} fam={sadFam} color="bg-amber-500" rk="sadbhav" pct={sadbhavPct} pctClass="bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" />
        </div>
      </div>
    </div>
  );
}

// Priority follow-up card: devotees introduced by Rakeshbhai / Ashishbhai.
export function PriorityCard({ list, onOpen, max = 6, onShowAll, className = '' }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useCollapsible(false);
  if (!list.length) return null;
  const by = [...new Set(list.map(priorityBy))].join(' / ');
  const limit = all ? list.length : max;
  return (
    <div className={`overflow-hidden rounded-xl border border-violet-100 bg-[#FAF7FE] dark:border-violet-900 ${className}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={`flex w-full items-start gap-3 p-3 text-left dark:bg-violet-950/30 sm:p-5 ${open ? 'border-b border-violet-100 dark:border-violet-900' : ''}`}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"><Star className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-300">Priority follow-up · {list.length}</p>
          <h2 className="text-[13px] font-semibold leading-snug text-text-main">{by} told you to follow up {list.length === 1 ? 'this yuvak' : 'these yuvaks'} on priority</h2>
          {open && <p className="mt-0.5 text-[11.5px] text-text-muted">Please contact them as soon as possible and meet them in person ASAP. 🙏</p>}
        </div>
        <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-violet-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (<>
      <ul className="divide-y divide-border-light px-4">
        {list.slice(0, limit).map(d => (
          <li key={d.id} className="flex items-center gap-2.5 py-1.5">
            <button onClick={() => onOpen?.(d)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <Avatar id={d.id} name={d.name} size="h-8 w-8 text-[11px]" />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold leading-snug text-text-main">{shortName(d)}</span>
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-tight text-text-muted">
                  <ReachBadge k={reachKeyOf(d)} />
                  <span>Ref: {priorityBy(d)}{d.area ? ` · ${d.area}` : ''}{d.followupKaryakarta ? ` · K.K. ${firstName(d.followupKaryakarta)}` : ''}</span>
                </span>
              </span>
            </button>
            <ContactButtons d={d} small waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
          </li>
        ))}
      </ul>
      {list.length > limit && (
        <button onClick={onShowAll || (() => setAll(true))} className="w-full border-t border-border-light py-2.5 text-xs font-bold text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950/40">
          <span className="inline-flex items-center gap-0.5">Show all {list.length}<ChevronRight className="h-3.5 w-3.5" /></span>
        </button>
      )}
      </>)}
    </div>
  );
}

export function SwayamSevakBadge() {
  return <span className="shrink-0 rounded bg-sky-50 px-1.5 py-px text-[10px] font-semibold text-sky-700 dark:bg-sky-950 dark:text-sky-300">Swayam Sevak</span>;
}

// Swayam Sevak card: devotees who can help the karyakarta in seva. The sevak
// should take their help and keep them close so they grow into karyakartas.
export function SwayamSevakCard({ list, onOpen, whole = false, className = '' }) {
  const [open, setOpen] = useCollapsible(false);
  if (!list.length) return null;
  const names = list.map(d => firstName(d.name));
  const who = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return (
    <div className={`overflow-hidden rounded-xl border border-sky-100 bg-[#F6FAFE] dark:border-sky-900 ${className}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={`flex w-full items-start gap-3 p-3 text-left dark:bg-sky-950/30 sm:p-5 ${open ? 'border-b border-sky-100 dark:border-sky-900' : ''}`}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"><Handshake className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">Swayam Sevak · {list.length}</p>
          {whole ? (
            <h2 className="text-[13px] font-semibold leading-snug text-text-main">These devotees help their karyakartas in seva — future karyakartas</h2>
          ) : (<>
            <h2 className="text-[13px] font-semibold leading-snug text-text-main">{who} can help you in seva</h2>
            {open && (
            <ul className="mt-1 space-y-0.5 text-[11.5px] text-text-muted">
              <li>Take their help to call and meet your devotees.</li>
              <li>Give them small seva and keep them close — they are your future karyakartas.</li>
            </ul>
            )}
          </>)}
        </div>
        <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-sky-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
      <ul className="divide-y divide-border-light px-4">
        {list.map(d => (
          <li key={d.id} className="flex items-center gap-2.5 py-1.5">
            <button onClick={() => onOpen?.(d)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
              <Avatar id={d.id} name={d.name} size="h-8 w-8 text-[11px]" />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold leading-snug text-text-main">{shortName(d)}</span>
                <span className="flex flex-wrap items-center gap-x-1.5 text-[11px] leading-tight text-text-muted">
                  <ReachBadge k={reachKeyOf(d)} />
                  <span>{[d.area, whole && d.followupKaryakarta ? `helps K.K. ${firstName(d.followupKaryakarta)}` : ''].filter(Boolean).join(' · ')}</span>
                </span>
              </span>
            </button>
            <ContactButtons d={d} small waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
          </li>
        ))}
      </ul>
      )}
    </div>
  );
}
