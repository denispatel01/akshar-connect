// Professional themes — each one changes the whole look (colour, font, corner
// radius, shadow depth, icon stroke, density), driven by a `data-theme`
// attribute on <html> and the token sets in index.css. Light/dark is separate
// (the existing dark-mode toggle) and every theme supports both.

export const THEMES = [
  { id: 'saffron',  name: 'Saffron',  tag: 'Warm & friendly',   swatch: '#E8711A', font: "'Inter', sans-serif" },
  { id: 'indigo',   name: 'Indigo',   tag: 'Modern SaaS',       swatch: '#4F46E5', font: "'Plus Jakarta Sans', sans-serif" },
  { id: 'graphite', name: 'Graphite', tag: 'Minimal & crisp',   swatch: '#0D9488', font: "'Space Grotesk', sans-serif" },
  { id: 'royal',    name: 'Royal',    tag: 'Corporate serif',   swatch: '#2563EB', font: "'Lora', serif" },
  { id: 'plum',     name: 'Plum',     tag: 'Elegant & airy',    swatch: '#7C3AED', font: "'Poppins', sans-serif" },
];

export const DEFAULT_THEME = 'saffron';
const KEY = 'ac-theme';

export function getTheme() {
  try {
    const t = localStorage.getItem(KEY);
    if (t && THEMES.some(x => x.id === t)) return t;
  } catch (e) { /* storage blocked */ }
  return DEFAULT_THEME;
}

export function applyTheme(id) {
  const t = THEMES.some(x => x.id === id) ? id : DEFAULT_THEME;
  try { document.documentElement.setAttribute('data-theme', t); } catch (e) { /* no DOM */ }
  // Keep the browser UI (status bar / address bar) colour in step with the theme.
  try {
    const sw = THEMES.find(x => x.id === t)?.swatch;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && sw) meta.setAttribute('content', sw);
  } catch (e) { /* ignore */ }
  return t;
}

export function setTheme(id) {
  const t = applyTheme(id);
  try { localStorage.setItem(KEY, t); } catch (e) { /* storage blocked */ }
  try { window.dispatchEvent(new CustomEvent('ac-theme-changed', { detail: { theme: t } })); } catch (e) { /* ignore */ }
  return t;
}
