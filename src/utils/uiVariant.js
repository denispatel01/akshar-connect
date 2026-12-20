// UI variants — each is a structurally different interface (layout, section
// arrangement and component style), not just a colour/font theme. Selected with
// a `data-ui` attribute on <html> and persisted per device. This is the
// scaffolding the whole app branches on; Home is the first screen implemented.
import { useEffect, useState } from 'react';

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

export function getUiVariant() {
  try {
    const v = localStorage.getItem(KEY);
    if (v && UI_VARIANTS.some(x => x.id === v)) return v;
  } catch (e) { /* storage blocked */ }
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
