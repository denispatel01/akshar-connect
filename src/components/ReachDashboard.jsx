import React, { useState } from 'react';
import { reachKeyOf } from '../context/ReachabilityFilter';
import { Avatar, ContactButtons, firstName } from './BasicUi';

// ─────────────────────────────────────────────────────────────────────────────
// Reach dashboard pieces shared by Basic (My Devotees) and Advanced (Home):
// the hero with big numbers + distribution bar, the four reach cards, and the
// priority follow-up card. Calm, professional colours (flat brand orange hero,
// white cards with a small colour accent).
//   100% = active · 75% = more sadbhav · 50% = less sadbhav ·
//   10% = registered only for Prabodh Swamiji darshan in Surat
// ─────────────────────────────────────────────────────────────────────────────

export const REACH = [
  { key: 'reach-active', pct: '100%', title: 'Active', sub: 'Regular in satsang', emoji: '💚',
    dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', seg: 'bg-white', chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  { key: 'reach-moderate', pct: '75%', title: 'More sadbhav', sub: 'Reachable, warm', emoji: '💛',
    dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', seg: 'bg-white/75', chip: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  { key: 'reach-50', pct: '50%', title: 'Less sadbhav', sub: 'Hard to reach', emoji: '🧡',
    dot: 'bg-orange-500', text: 'text-orange-600 dark:text-orange-400', seg: 'bg-white/50', chip: 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300' },
  { key: 'reach-unknown', pct: '10%', title: 'Darshan only', sub: 'Registered for Prabodh Swamiji darshan in Surat', emoji: '🤍',
    dot: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400', seg: 'bg-white/25', chip: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
];
export const REACH_BY = Object.fromEntries(REACH.map(r => [r.key, r]));
// Personal touch is asked only for 75% and 50% devotees. 10% devotees are
// registered just for darshan, so sevaks are not asked to chase them.
export const NEEDS_TOUCH = ['reach-moderate', 'reach-50'];

// Priority follow-up: devotees introduced by Rakeshbhai (stored as "Rakeshkaka"
// / "Rakesh Kaka") or Ashishbhai. "Tarak Ashishbhai …" is someone else, so the
// reference must START with the name.
export const priorityBy = (d) => {
  const r = String(d?.reference || '').trim().toLowerCase();
  if (r.startsWith('rakesh')) return 'Rakeshbhai';
  if (r.startsWith('ashish')) return 'Ashishbhai';
  return '';
};
export const isPriority = (d) => !!priorityBy(d);

// Counts per reach key (+ none, touch, priority, all) for a devotee list.
export function reachCounts(list) {
  const c = { all: list.length, none: 0, touch: 0, priority: 0 };
  REACH.forEach(r => { c[r.key] = 0; });
  list.forEach(d => {
    const k = reachKeyOf(d);
    if (k in c) c[k]++; else c.none++;
    if (NEEDS_TOUCH.includes(k)) c.touch++;
    if (isPriority(d)) c.priority++;
  });
  return c;
}

export function ReachBadge({ k }) {
  const r = REACH_BY[k];
  if (!r) return <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">Not rated</span>;
  return <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-black ${r.chip}`}>{r.pct}</span>;
}

export function PriorityBadge() {
  return <span className="shrink-0 rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-black text-violet-700 dark:bg-violet-950 dark:text-violet-300">⭐ Priority</span>;
}

export const greetingPart = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

// Hero: greeting, title, big stats [[value, label, onClick?], …], optional
// action, and a subtle reach distribution bar (white shades on brand orange).
export function ReachHero({ title, stats = [], counts, action, className = '' }) {
  return (
    <div className={`relative overflow-hidden rounded-3xl bg-primary p-5 text-white shadow-md sm:p-7 ${className}`}>
      <div className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 rounded-full opacity-25"
        style={{ background: 'radial-gradient(circle, rgba(255,210,170,1) 0%, transparent 70%)' }} />
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white/85">{greetingPart()} · Jay Swaminarayan 🙏</p>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        </div>
        {action}
      </div>
      {stats.length > 0 && (
        <div className={`relative mt-4 ${stats.length > 3 ? 'grid grid-cols-4 gap-2' : 'flex flex-wrap gap-x-6 gap-y-3'} items-end sm:flex sm:flex-wrap sm:gap-x-10`}>
          {stats.map(([v, l, onClick]) => {
            const Tag = onClick ? 'button' : 'div';
            return (
              <Tag key={l} onClick={onClick} className={`text-left ${onClick ? 'rounded-xl transition-opacity hover:opacity-85' : ''}`}>
                <p className={`${stats.length > 3 ? 'text-2xl' : 'text-3xl'} font-black leading-none sm:text-4xl`}>{v}</p>
                <p className="mt-1 truncate text-[11px] font-semibold text-white/80 sm:text-xs">{l}</p>
              </Tag>
            );
          })}
        </div>
      )}
      {counts && counts.all > 0 && (
        <div className="relative mt-5">
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-white/15">
            {REACH.map(r => counts[r.key] > 0 && (
              <div key={r.key} className={`${r.seg} h-full first:rounded-l-full last:rounded-r-full`} style={{ width: `${(counts[r.key] / counts.all) * 100}%` }} title={`${r.pct}: ${counts[r.key]}`} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-white/85">
            {REACH.map(r => <span key={r.key} className="flex items-center gap-1.5"><i className={`inline-block h-2 w-2 rounded-full ${r.seg}`} />{r.pct} · {counts[r.key]}</span>)}
            {counts.none > 0 && <span>Not rated · {counts.none}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// The four reach cards (white, colour accent). `active` = selected key; onPick(key).
export function ReachTiles({ counts, active, onPick, ofLabel = 'of your devotees', className = '' }) {
  return (
    <div className={`grid grid-cols-2 gap-3 lg:grid-cols-4 ${className}`}>
      {REACH.map(r => {
        const n = counts[r.key] || 0;
        const share = counts.all ? Math.round((n / counts.all) * 100) : 0;
        const on = active === r.key;
        return (
          <button key={r.key} onClick={() => onPick?.(r.key)} aria-pressed={on}
            className={`rounded-3xl border bg-surface p-4 text-left transition-colors hover:border-primary active:scale-[0.99] ${on ? 'border-primary ring-2 ring-primary/30' : 'border-border-light'}`}>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-black text-text-main"><i className={`h-2.5 w-2.5 rounded-full ${r.dot}`} />{r.pct}</span>
              <span className="text-[11px] font-bold text-text-muted">{share}%</span>
            </div>
            <p className={`mt-2 text-3xl font-black leading-none ${r.text}`}>{n}</p>
            <p className="mt-1.5 text-sm font-bold text-text-main">{r.title}</p>
            <p className="line-clamp-2 text-[11px] text-text-muted">{r.sub}</p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-bg-base"><div className={`h-full rounded-full ${r.dot}`} style={{ width: `${share}%` }} /></div>
            <p className="mt-1 text-[10px] font-semibold text-text-muted">{share}% {ofLabel}</p>
          </button>
        );
      })}
    </div>
  );
}

// Priority follow-up card: devotees introduced by Rakeshbhai / Ashishbhai.
export function PriorityCard({ list, onOpen, max = 6, onShowAll, className = '' }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const by = [...new Set(list.map(priorityBy))].join(' / ');
  const limit = all ? list.length : max;
  return (
    <div className={`overflow-hidden rounded-3xl border border-violet-200 bg-surface dark:border-violet-900 ${className}`}>
      <div className="flex items-start gap-3 border-b border-violet-100 bg-violet-50/60 p-4 dark:border-violet-900 dark:bg-violet-950/30 sm:p-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-2xl dark:bg-violet-900/60">⭐</span>
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-wider text-violet-700 dark:text-violet-300">Priority follow-up · {list.length}</p>
          <h2 className="text-base font-black leading-snug text-text-main">{by} told you to follow up {list.length === 1 ? 'this yuvak' : 'these yuvaks'} on priority</h2>
          <p className="mt-0.5 text-sm text-text-muted">Please contact them as soon as possible and meet them in person ASAP. 🙏</p>
        </div>
      </div>
      <ul className="divide-y divide-border-light px-4">
        {list.slice(0, limit).map(d => (
          <li key={d.id} className="flex items-center gap-3 py-2.5">
            <button onClick={() => onOpen?.(d)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <Avatar id={d.id} name={d.name} />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5"><span className="truncate text-sm font-bold text-text-main">{d.name}</span><ReachBadge k={reachKeyOf(d)} /></span>
                <span className="block truncate text-[11px] text-text-muted">Ref: {priorityBy(d)}{d.area ? ` · ${d.area}` : ''}{d.followupKaryakarta ? ` · K.K. ${firstName(d.followupKaryakarta)}` : ''}</span>
              </span>
            </button>
            <ContactButtons d={d} waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
          </li>
        ))}
      </ul>
      {list.length > limit && (
        <button onClick={onShowAll || (() => setAll(true))} className="w-full border-t border-border-light py-2.5 text-xs font-bold text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950/40">
          Show all {list.length} →
        </button>
      )}
    </div>
  );
}
