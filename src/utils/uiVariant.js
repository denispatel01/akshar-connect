// UI variants — each is a structurally different interface (layout, section
// arrangement and component style), not just a colour/font theme. Selected with
// a `data-ui` attribute on <html> and persisted per device. This is the
// scaffolding the whole app branches on; Home is the first screen implemented.
import { createContext, useContext, useEffect, useState } from 'react';

export const UI_VARIANTS = [
  { id: 'classic',   name: 'Classic',   tag: 'Cards & sections (original)' },
  { id: 'dashboard', name: 'Dashboard',  tag: 'KPI tiles, data-dense' },
  { id: 'list',      name: 'List',       tag: 'Compact rows, fast' },
  { id: 'minimal',   name: 'Minimal',    tag: 'Essentials only, airy' },
  { id: 'magazine',  name: 'Magazine',   tag: 'Imagery & content forward' },
  { id: 'seva',      name: 'Seva',        tag: 'Task board: who to call today' },
];

export const DEFAULT_UI_VARIANT = 'classic';
const KEY = 'ac-ui-variant';
const EVT = 'ac-uivariant-changed';

// Akshar One: the app now ships a single unified layout. The old per-device
// variant selection is retired — always return the one canonical variant so every
// `useUiVariant()` / density branch resolves to it. (KEY/EVT kept only so any
// stored value is harmlessly ignored; the picker UIs have been removed.)
export function getUiVariant() {
  return DEFAULT_UI_VARIANT;
}

export function applyUiVariant(id) {
  const v = UI_VARIANTS.some(x => x.id === id) ? id : DEFAULT_UI_VARIANT;
  try { document.documentElement.setAttribute('data-ui', v); } catch (e) { /* no DOM */ }
  return v;
}

export function setUiVariant(id) {
  const v = applyUiVariant(id);
  try { localStorage.setItem(KEY, v); } catch (e) { /* storage blocked */ }
  try { window.dispatchEvent(new CustomEvent(EVT, { detail: { variant: v } })); } catch (e) { /* ignore */ }
  return v;
}

// Subscribe a component to the active variant so it re-renders on change.
export function useUiVariant() {
  const [variant, setVariant] = useState(getUiVariant());
  useEffect(() => {
    const on = (e) => setVariant(e?.detail?.variant || getUiVariant());
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return variant;
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared density tokens so inner data pages (Devotees, Follow-up, Attendance,
// Reports) restyle consistently with the chosen variant — not just Home. Every
// value is a COMPLETE Tailwind class literal so the JIT keeps it, and every
// responsive grid keeps a `grid-cols-1` mobile base so nothing overflows on a
// phone. These knobs are presentation-only: layout density, container width,
// card shape — never data, colour semantics, or money/Ghari code (those pages
// stay 'classic' regardless of the active variant).
// ─────────────────────────────────────────────────────────────────────────────
export const UI_DENSITY = {
  classic: {
    wrap: 'max-w-5xl', wrapWide: 'max-w-[1500px]',
    cardGrid: 'grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4',
    cardPad: 'px-3 py-2.5', cardRadius: 'rounded-xl',
    avatar: 'h-9 w-9', rowPy: 'py-1.5', sectionGap: 'space-y-3', listGap: 'space-y-2.5',
    statGrid: 'grid-cols-3',
  },
  dashboard: {
    wrap: 'max-w-6xl', wrapWide: 'max-w-[1600px]',
    cardGrid: 'grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4',
    cardPad: 'px-3 py-2', cardRadius: 'rounded-lg',
    avatar: 'h-8 w-8', rowPy: 'py-1.5', sectionGap: 'space-y-2.5', listGap: 'space-y-2',
    statGrid: 'grid-cols-3',
  },
  list: {
    wrap: 'max-w-4xl', wrapWide: 'max-w-[1400px]',
    cardGrid: 'grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4',
    cardPad: 'px-3 py-1.5', cardRadius: 'rounded-md',
    avatar: 'h-7 w-7', rowPy: 'py-1', sectionGap: 'space-y-2', listGap: 'space-y-1.5',
    statGrid: 'grid-cols-3',
  },
  minimal: {
    wrap: 'max-w-3xl', wrapWide: 'max-w-4xl',
    cardGrid: 'grid-cols-1 gap-4 sm:grid-cols-1 lg:grid-cols-2',
    cardPad: 'px-4 py-3.5', cardRadius: 'rounded-xl',
    avatar: 'h-10 w-10', rowPy: 'py-3', sectionGap: 'space-y-5', listGap: 'space-y-3',
    statGrid: 'grid-cols-1 sm:grid-cols-3',
  },
  magazine: {
    wrap: 'max-w-5xl', wrapWide: 'max-w-6xl',
    cardGrid: 'grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3',
    cardPad: 'px-4 py-4', cardRadius: 'rounded-2xl',
    avatar: 'h-12 w-12', rowPy: 'py-3', sectionGap: 'space-y-4', listGap: 'space-y-4',
    statGrid: 'grid-cols-3',
  },
  // 'seva' is a compact, task-focused mode (added on main as a 6th variant by a
  // sibling session). Mirror the list/dashboard density so inner pages restyle
  // for it rather than falling back to classic once that branch merges.
  seva: {
    wrap: 'max-w-4xl', wrapWide: 'max-w-[1400px]',
    cardGrid: 'grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4',
    cardPad: 'px-3 py-2', cardRadius: 'rounded-lg',
    avatar: 'h-8 w-8', rowPy: 'py-1.5', sectionGap: 'space-y-2.5', listGap: 'space-y-2',
    statGrid: 'grid-cols-3',
  },
};

// Lets a subtree pin a fixed variant regardless of the live selection — used to
// keep money/Ghari pages rendering 'classic' even when the app is in another
// variant (wrap such a page in <UiDensityOverride.Provider value="classic">).
export const UiDensityOverride = createContext(null);

// A component-facing hook: the active variant plus its density tokens. A parent
// override (e.g. Ghari forcing 'classic') wins over the live selection.
export function useUiDensity() {
  const forced = useContext(UiDensityOverride);
  const live = useUiVariant();
  const v = forced || live;
  return { variant: v, ...(UI_DENSITY[v] || UI_DENSITY.classic) };
}
