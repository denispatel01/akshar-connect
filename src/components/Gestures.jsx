// App-wide touch gestures.
//  • useSwipeNav  — swipe left/right on the page content to move between the
//                   bottom-bar pages (or back, from a page that isn't on the bar).
//  • GestureLayer — long-press anything:
//        – a row marked data-longpress (devotee rows) opens its quick-action sheet
//          (rows listen for the native `contextmenu` event, which we also fire
//          ourselves on browsers that don't, e.g. iOS);
//        – any other button/link/icon shows a small hint saying what it does
//          (its title / aria-label / text).
//  • openQuickActions({ title, sub, actions }) — show the bottom action sheet.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const LONG_MS = 500;
const MOVE_TOL = 10;

// True when the touch began inside something that owns horizontal gestures:
// inputs, sliders, horizontally scrollable strips, fixed overlays/sheets, maps.
function blocksSwipe(el, root) {
  for (let n = el; n && n !== root && n !== document.body; n = n.parentElement) {
    if (n.matches?.('input, textarea, select, [contenteditable="true"], [data-no-swipe], .leaflet-container, canvas')) return true;
    const cs = getComputedStyle(n);
    if (cs.position === 'fixed') return true;
    if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 2) return true;
  }
  return false;
}

/** Swipe between pages. `order` = page ids left→right; `onGo(id)` navigates; `onBack()` for pages off the bar.
 *  Listeners attach once per mounted element; the latest options live in a ref so
 *  App's frequent re-renders don't reset a swipe that's in progress. */
export function useSwipeNav(ref, opts) {
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const sRef = useRef(null); // in-progress swipe; survives listener re-attach
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const start = (e) => {
      if (e.touches.length !== 1 || optsRef.current.enabled === false) { sRef.current = null; return; }
      const t = e.touches[0];
      // Leave the screen edges to the phone's own back gesture.
      if (t.clientX < 18 || t.clientX > window.innerWidth - 18 || blocksSwipe(e.target, root)) { sRef.current = null; return; }
      sRef.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    };
    const end = (e) => {
      const s = sRef.current;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x, dy = t.clientY - s.y, dt = Date.now() - s.t;
      sRef.current = null;
      if (dt > 700 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (window.getSelection?.().toString()) return;
      const { order, active, onGo, onBack } = optsRef.current;
      const i = order.indexOf(active);
      if (i === -1) { if (dx > 0 && onBack) onBack(); return; }
      const next = order[i + (dx < 0 ? 1 : -1)];
      if (next) onGo(next);
    };
    root.addEventListener('touchstart', start, { passive: true });
    root.addEventListener('touchend', end, { passive: true });
    return () => { root.removeEventListener('touchstart', start); root.removeEventListener('touchend', end); };
  });
}

export function openQuickActions(detail) {
  window.dispatchEvent(new CustomEvent('ac-quick-actions', { detail }));
}

/** Handler for a row's onContextMenu → opens its quick actions (long-press / right-click). */
export const longPressActions = (build) => (e) => {
  e.preventDefault();
  e.stopPropagation();
  try { navigator.vibrate?.(12); } catch (err) { /* ignore */ }
  openQuickActions(build());
};

function hintText(el) {
  const n = el.closest('[title], [aria-label], button, a, [role="button"]');
  if (!n) return null;
  const txt = n.getAttribute('title') || n.getAttribute('aria-label') || '';
  if (txt) return { n, txt };
  // Buttons with visible text don't need a hint.
  return null;
}

export function GestureLayer() {
  const [hint, setHint] = useState(null);
  const [sheet, setSheet] = useState(null);

  useEffect(() => {
    let timer = null, start = null, nativeFired = false, suppressUntil = 0;
    const clear = () => { clearTimeout(timer); timer = null; };
    const onStart = (e) => {
      if (e.touches.length !== 1) return clear();
      const t = e.touches[0];
      start = { x: t.clientX, y: t.clientY, target: e.target };
      nativeFired = false;
      clear();
      timer = setTimeout(() => {
        timer = null;
        const row = start.target.closest?.('[data-longpress]');
        if (row) {
          // Android already fires contextmenu on long-press; others (iOS) don't.
          if (!nativeFired) row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: start.x, clientY: start.y }));
          suppressUntil = Date.now() + 900;
          return;
        }
        const h = hintText(start.target);
        if (h) {
          const r = h.n.getBoundingClientRect();
          setHint({ txt: h.txt, x: Math.min(Math.max(r.left + r.width / 2, 70), window.innerWidth - 70), y: r.top });
          try { navigator.vibrate?.(8); } catch (err) { /* ignore */ }
          suppressUntil = Date.now() + 900;
          setTimeout(() => setHint(null), 1600);
        }
      }, LONG_MS);
    };
    const onMove = (e) => {
      if (!timer || !start) return;
      const t = e.touches[0];
      if (Math.abs(t.clientX - start.x) > MOVE_TOL || Math.abs(t.clientY - start.y) > MOVE_TOL) clear();
    };
    const onCtx = (e) => {
      nativeFired = true;
      // A long-press that showed a hint shouldn't also pop the browser's link menu.
      if (Date.now() < suppressUntil && !e.target.closest?.('[data-longpress]')) e.preventDefault();
    };
    // The tap that ends a long-press must not also "click" (e.g. dial a number).
    const onClick = (e) => { if (Date.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); suppressUntil = 0; } };
    const onQuick = (e) => setSheet(e.detail);
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true });
    document.addEventListener('touchend', clear, { passive: true });
    document.addEventListener('touchcancel', clear, { passive: true });
    document.addEventListener('contextmenu', onCtx, true);
    document.addEventListener('click', onClick, true);
    window.addEventListener('ac-quick-actions', onQuick);
    return () => {
      clear();
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', clear);
      document.removeEventListener('touchcancel', clear);
      document.removeEventListener('contextmenu', onCtx, true);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('ac-quick-actions', onQuick);
    };
  }, []);

  return createPortal(
    <>
      {hint && (
        <div className="pointer-events-none fixed z-[300] -translate-x-1/2 -translate-y-full rounded-lg bg-text-main px-2.5 py-1 text-[11.5px] font-medium text-surface shadow-lg"
          style={{ left: hint.x, top: Math.max(hint.y - 6, 40) }}>{hint.txt}</div>
      )}
      {sheet && (
        <div className="fixed inset-0 z-[250] flex items-end justify-center bg-black/40" onClick={() => setSheet(null)}>
          <div className="w-full max-w-md rounded-t-2xl bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-border-light" />
            <div className="mb-2 flex items-start gap-2 px-1">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-text-main">{sheet.title}</p>
                {sheet.sub && <p className="truncate text-[11.5px] text-text-muted">{sheet.sub}</p>}
              </div>
              <button type="button" onClick={() => setSheet(null)} aria-label="Close" className="grid h-7 w-7 place-items-center rounded-full bg-bg-base text-text-muted"><X className="h-4 w-4" /></button>
            </div>
            <div className="divide-y divide-border-light overflow-hidden rounded-xl border border-border-light">
              {(sheet.actions || []).filter(Boolean).map((a) => {
                const body = <>{a.icon && <a.icon className={`h-4 w-4 ${a.tone || 'text-text-muted'}`} />}<span className="flex-1 text-left">{a.label}</span></>;
                const cls = 'flex w-full items-center gap-3 px-3 py-2.5 text-[13px] font-medium text-text-main hover:bg-bg-base active:bg-bg-base';
                return a.href
                  ? <a key={a.label} href={a.href} target={a.blank ? '_blank' : undefined} rel={a.blank ? 'noreferrer' : undefined} className={cls} onClick={() => setSheet(null)}>{body}</a>
                  : <button key={a.label} type="button" className={cls} onClick={() => { setSheet(null); a.onClick?.(); }}>{body}</button>;
              })}
            </div>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}

/** Standard devotee quick actions. `mob`/`wa` must already respect privacy rules. */
export function devoteeActions({ d, mob, wa, onOpen, icons, extra = [] }) {
  const { User, Phone, MessageCircle, Copy } = icons;
  const first = d.firstName || String(d.name || '').split(' ')[0] || '';
  const digits = String(mob || '').replace(/\D/g, '').slice(-10);
  const waDigits = String(wa || mob || '').replace(/\D/g, '').slice(-10);
  return {
    title: d.name,
    sub: [d.id, d.area].filter(Boolean).join(' · '),
    actions: [
      onOpen && { label: 'Open profile', icon: User, tone: 'text-primary', onClick: () => onOpen(d) },
      digits && { label: `Call ${digits}`, icon: Phone, tone: 'text-sky-600', href: `tel:${digits}` },
      waDigits && { label: 'WhatsApp', icon: MessageCircle, tone: 'text-emerald-600', blank: true, href: `https://wa.me/91${waDigits}?text=${encodeURIComponent(`Jai Swaminarayan ${first} 🙏`)}` },
      digits && { label: 'Copy number', icon: Copy, onClick: () => { try { navigator.clipboard?.writeText(digits); } catch (e) { /* ignore */ } } },
      ...extra,
    ],
  };
}
