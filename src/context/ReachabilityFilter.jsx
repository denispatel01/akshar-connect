// ===========================================================================
// App-wide Reachability filter
// ---------------------------------------------------------------------------
// A single shared selection of Reachability tiers (100% / 75% / 50% / 10%) that
// every devotee-list page reads, plus a pill bar to change it. The selection is
// persisted so it stays consistent as you move around the app.
//
// Default: 100% selected. A devotee passes the filter when:
//   • they have NO Reachability rating yet (unrated are ALWAYS shown — nobody
//     disappears while tagging is still in progress), OR
//   • their rating is one of the selected tiers.
// ===========================================================================
import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { Activity, BadgeCheck, Sun, CloudSun, Eye } from 'lucide-react';

// Reachability tag keys in display order (must match tagCatalog.js).
export const REACH_PILLS = [
  { key: 'reach-active',   label: 'Regular',      icon: BadgeCheck },
  { key: 'reach-moderate', label: 'Sadbhav 75%',  icon: Sun },
  { key: 'reach-50',       label: 'Sadbhav 50%',  icon: CloudSun },
  { key: 'reach-unknown',  label: 'Darshan only', icon: Eye },
];
const REACH_KEYS = REACH_PILLS.map(p => p.key);
const DEFAULT_SEL = ['reach-active'];
const STORAGE_KEY = 'ac_reach_filter_v1';

// The reachability key currently on a devotee's tags, or '' if unrated.
export const reachKeyOf = (d) => (d?.tags || []).find(k => REACH_KEYS.includes(k)) || '';

const ReachCtx = createContext(null);

export function ReachabilityProvider({ children }) {
  const [sel, setSelState] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter(k => REACH_KEYS.includes(k));
      }
    } catch { /* ignore */ }
    return [...DEFAULT_SEL];
  });

  const setSel = useCallback((next) => {
    setSelState(prev => {
      const val = typeof next === 'function' ? next(prev) : next;
      const clean = (Array.isArray(val) ? val : []).filter(k => REACH_KEYS.includes(k));
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
      return clean;
    });
  }, []);

  const toggle = useCallback((key) => {
    setSel(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  }, [setSel]);

  // A devotee passes when unrated, or when their tier is selected.
  const passesReach = useCallback((d) => {
    const r = reachKeyOf(d);
    if (!r) return true;            // unrated → always visible
    return sel.includes(r);
  }, [sel]);

  const value = useMemo(() => ({ sel, setSel, toggle, passesReach }), [sel, setSel, toggle, passesReach]);
  return <ReachCtx.Provider value={value}>{children}</ReachCtx.Provider>;
}

export function useReachFilter() {
  const ctx = useContext(ReachCtx);
  // Fail-safe: if used outside the provider, behave as "show everyone".
  if (!ctx) return { sel: [...DEFAULT_SEL], setSel: () => {}, toggle: () => {}, passesReach: () => true };
  return ctx;
}

// ── Pill bar ────────────────────────────────────────────────────────────────
// Multi-select reachability pills. Drop <ReachabilityPills /> near a page's
// search/filter bar; it reads/writes the shared selection automatically.
export function ReachabilityPills({ className = '' }) {
  const { sel, toggle } = useReachFilter();
  return (
    // flex-wrap: on phones the pills wrap to a 2nd line instead of running off-screen (unreachable).
    <div className={`flex min-w-0 max-w-full flex-wrap items-center gap-1.5 ${className}`}>
      <span className="mr-0.5 inline-flex select-none items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted"><Activity className="h-3 w-3" />Reach</span>
      {REACH_PILLS.map(p => {
        const on = sel.includes(p.key);
        return (
          <button
            key={p.key}
            type="button"
            onClick={() => toggle(p.key)}
            aria-pressed={on}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
              on ? 'border-text-main bg-text-main text-surface font-semibold' : 'border-border-light bg-surface text-text-main hover:border-text-muted'
            }`}>
            {p.icon && <p.icon className="h-3 w-3" />}{p.label}
          </button>
        );
      })}
    </div>
  );
}
