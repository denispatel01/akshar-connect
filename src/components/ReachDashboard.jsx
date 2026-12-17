import React from 'react';
import { reachKeyOf } from '../context/ReachabilityFilter';

// ─────────────────────────────────────────────────────────────────────────────
// Reach dashboard pieces shared by Basic (My Devotees) and Advanced (Home):
// the orange hero with big numbers + distribution bar, and the four reach tiles.
//   100% = active · 75% = more sadbhav · 50% = less sadbhav ·
//   10% = only for Prabodh Swamiji darshan in Surat
// ─────────────────────────────────────────────────────────────────────────────

export const REACH = [
  { key: 'reach-active', pct: '100%', title: 'Active', sub: 'Regular in satsang', emoji: '💚',
    tile: 'from-emerald-500 to-emerald-600', bar: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  { key: 'reach-moderate', pct: '75%', title: 'More sadbhav', sub: 'Reachable, warm', emoji: '💛',
    tile: 'from-amber-400 to-amber-500', bar: 'bg-amber-400', chip: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  { key: 'reach-50', pct: '50%', title: 'Less sadbhav', sub: 'Hard to reach', emoji: '🧡',
    tile: 'from-orange-500 to-orange-600', bar: 'bg-orange-500', chip: 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300' },
  { key: 'reach-unknown', pct: '10%', title: 'Darshan only', sub: 'Prabodh Swamiji darshan in Surat', emoji: '🤍',
    tile: 'from-rose-500 to-rose-600', bar: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
];
export const REACH_BY = Object.fromEntries(REACH.map(r => [r.key, r]));
export const NEEDS_TOUCH = ['reach-moderate', 'reach-50', 'reach-unknown'];

// Counts per reach key (+ none, touch, all) for a devotee list.
export function reachCounts(list) {
  const c = { all: list.length, none: 0, touch: 0 };
  REACH.forEach(r => { c[r.key] = 0; });
  list.forEach(d => { const k = reachKeyOf(d); if (k in c) c[k]++; else c.none++; if (NEEDS_TOUCH.includes(k)) c.touch++; });
  return c;
}

export function ReachBadge({ k }) {
  const r = REACH_BY[k];
  if (!r) return <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">Not rated</span>;
  return <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-black ${r.chip}`}>{r.pct}</span>;
}

export const greetingPart = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

// Orange hero: greeting, title, big stats [[value, label], …], optional action,
// and the reach distribution bar for `counts`.
export function ReachHero({ title, stats = [], counts, action, className = '' }) {
  return (
    <div className={`relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#FF9D52] via-[#F57C25] to-[#D9560B] p-5 text-white shadow-lg shadow-orange-500/20 sm:p-7 ${className}`}>
      <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-16 right-16 h-40 w-40 rounded-full bg-white/10" />
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white/85">{greetingPart()} · Jay Swaminarayan 🙏</p>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
        </div>
        {action}
      </div>
      {stats.length > 0 && (
        <div className={`relative mt-4 ${stats.length > 3 ? 'grid grid-cols-4 gap-2' : 'flex flex-wrap gap-x-6 gap-y-3'} items-end sm:flex sm:flex-wrap sm:gap-x-8`}>
          {stats.map(([v, l, onClick]) => {
            const Tag = onClick ? 'button' : 'div';
            return (
              <Tag key={l} onClick={onClick} className={`text-left ${onClick ? 'rounded-xl transition-opacity hover:opacity-85' : ''}`}>
                <p className={`${stats.length > 3 ? 'text-[26px]' : 'text-4xl'} font-black leading-none sm:text-5xl`}>{v}</p>
                <p className="mt-1 truncate text-[11px] font-semibold text-white/85 sm:text-xs">{l}</p>
              </Tag>
            );
          })}
        </div>
      )}
      {counts && counts.all > 0 && (
        <div className="relative mt-5">
          <div className="flex h-3 overflow-hidden rounded-full bg-white/25">
            {REACH.map(r => counts[r.key] > 0 && (
              <div key={r.key} className={`${r.bar} h-full border-r border-white/40 last:border-0`} style={{ width: `${(counts[r.key] / counts.all) * 100}%` }} title={`${r.pct}: ${counts[r.key]}`} />
            ))}
            {counts.none > 0 && <div className="h-full bg-slate-300" style={{ width: `${(counts.none / counts.all) * 100}%` }} />}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 text-[10px] font-bold text-white/90">
            {REACH.map(r => <span key={r.key}>{r.emoji} {r.pct} · {counts[r.key]}</span>)}
            {counts.none > 0 && <span>⚪ Not rated · {counts.none}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// The four big reach tiles. `active` = selected key (ring); onPick(key).
export function ReachTiles({ counts, active, onPick, ofLabel = 'of your devotees', className = '' }) {
  return (
    <div className={`grid grid-cols-2 gap-3 lg:grid-cols-4 ${className}`}>
      {REACH.map(r => {
        const n = counts[r.key] || 0;
        const share = counts.all ? Math.round((n / counts.all) * 100) : 0;
        const on = active === r.key;
        return (
          <button key={r.key} onClick={() => onPick?.(r.key)} aria-pressed={on}
            className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${r.tile} p-4 text-left text-white shadow-md transition-transform active:scale-[0.98] ${on ? 'ring-4 ring-offset-2 ring-offset-bg-base ring-text-main/70' : ''}`}>
            <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/15" />
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-white/25 px-2 py-0.5 text-xs font-black">{r.pct}</span>
              <span className="text-xl">{r.emoji}</span>
            </div>
            <p className="mt-3 text-4xl font-black leading-none">{n}</p>
            <p className="mt-1.5 text-sm font-black">{r.title}</p>
            <p className="line-clamp-2 text-[11px] font-semibold text-white/85">{r.sub}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-white" style={{ width: `${share}%` }} /></div>
            <p className="mt-1 text-[10px] font-bold text-white/85">{share}% {ofLabel}</p>
          </button>
        );
      })}
    </div>
  );
}
