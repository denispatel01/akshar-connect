import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  LogOut,
  Moon,
  Sun,
  ArrowLeft,
  RefreshCw,
  Menu,
  X,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
} from 'lucide-react';
import { getAllNavItems, getPrimaryMobile } from '../utils/navItems';
import { THEMES, getTheme, setTheme } from '../utils/theme';
import { UI_VARIANTS, getUiVariant, setUiVariant, useUiVariant } from '../utils/uiVariant';
import { useNewFeed } from '../utils/useNewFeed';
import GlobalSearch from './GlobalSearch';
import { dataService } from '../services/dataService';
import { isBirthdayToday } from '../utils/birthdays';

// Soft coloured icon tiles for the Menu grid (cycled per item).
const MENU_TINTS = [
  'bg-[#EEF4FD] text-[#2A63B0] dark:bg-sky-950/50 dark:text-sky-300',
  'bg-[#FDF3E8] text-[#B75B12] dark:bg-orange-950/50 dark:text-orange-300',
  'bg-[#ECF7F1] text-[#16794C] dark:bg-emerald-950/50 dark:text-emerald-300',
  'bg-[#FDEEF3] text-[#B8325A] dark:bg-rose-950/50 dark:text-rose-300',
  'bg-[#F5EEFC] text-[#7A3FB0] dark:bg-violet-950/50 dark:text-violet-300',
  'bg-[#E8F6F7] text-[#167680] dark:bg-teal-950/50 dark:text-teal-300',
];

export default function Navbar({ activePage, setActivePage, user, onLogout, onBack, canBack, onRefresh, refreshing, isDarkMode, toggleDarkMode, updateAvailable, onHardRefresh, sidebarCollapsed, onToggleSidebar, uiMode = 'advanced', onSetUiMode }) {
  const isAdmin = user?.role === 'Admin';
  const isSevak = user?.role === 'Sevak';
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [theme, setThemeState] = useState(getTheme());
  const pickTheme = (id) => { setThemeState(setTheme(id)); };
  const pickVariant = (id) => { setUiVariant(id); };

  // The Home page's search bar (and any other entry point) opens global search by
  // firing this event, so we don't have to thread a callback through the app.
  useEffect(() => {
    const open = () => setSearchOpen(true);
    window.addEventListener('ac-open-search', open);
    return () => window.removeEventListener('ac-open-search', open);
  }, []);

  // Lock the page behind the Menu sheet so dragging inside the sheet scrolls the
  // sheet — not the background screen.
  useEffect(() => {
    if (!moreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [moreOpen]);

  // Make the Menu easy to close: Esc, and the phone's Back button / gesture.
  // Opening pushes a history entry so Back simply dismisses the Menu instead of
  // leaving the app.
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setMoreOpen(false); };
    const onPop = () => setMoreOpen(false);
    window.addEventListener('keydown', onKey);
    window.history.pushState({ acMenu: true }, '');
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onPop);
      // If we're closing for a reason other than Back, remove the entry we pushed.
      if (window.history.state && window.history.state.acMenu) window.history.back();
    };
  }, [moreOpen]);

  // Swipe-down-to-dismiss. `drag` is how far the sheet has been pulled down (px).
  const [drag, setDrag] = useState(0);
  const dragStart = useRef(null);
  const onDragStart = (e) => { dragStart.current = e.touches ? e.touches[0].clientY : e.clientY; };
  const onDragMove = (e) => {
    if (dragStart.current == null) return;
    const y = e.touches ? e.touches[0].clientY : e.clientY;
    setDrag(Math.max(0, y - dragStart.current));
  };
  const onDragEnd = () => {
    if (dragStart.current == null) return;
    const far = drag > 110;
    dragStart.current = null;
    setDrag(0);
    if (far) setMoreOpen(false);
  };

  const [hasNewFeed, clearNewFeed] = useNewFeed();

  // Lightweight "something to see" dot on the bell — announcements or a birthday today.
  const [hasNotifs, setHasNotifs] = useState(false);
  useEffect(() => {
    const check = () => {
      try {
        const anns = (dataService.getCachedAnnouncements?.() || []);
        const bday = (dataService.getDevotees?.() || []).some((d) => isBirthdayToday(d.dob));
        setHasNotifs(anns.length > 0 || bday);
      } catch { /* ignore */ }
    };
    check();
    window.addEventListener('ac-push-received', check);
    return () => window.removeEventListener('ac-push-received', check);
  }, []);

  const longPressTimer = useRef(null);
  const startLongPress = () => { longPressTimer.current = setTimeout(() => onHardRefresh?.(), 1500); };
  const cancelLongPress = () => { clearTimeout(longPressTimer.current); };

  // ── Mobile: 3 core tabs + a Menu (hamburger). Everything else goes in the Menu,
  // so adding modules never makes the bar taller/crowded. ──────────────────────
  const primaryMobile = getPrimaryMobile(user, uiMode);

  // Per-variant bottom-nav personality. The bar stays full-width and `fixed`
  // (never detached/scrollable) and routing is identical — only the look changes.
  const uiVariant = useUiVariant();
  const NAV_CFG = {
    classic:   { label: true,  indicator: 'pill', py: 'py-2.5', stroke: 1.8 },
    dashboard: { label: true,  indicator: 'top',  py: 'py-2.5', stroke: 2 },
    list:      { label: true,  indicator: 'dot',  py: 'py-2',   stroke: 1.9, dense: true },
    minimal:   { label: false, indicator: 'fill', py: 'py-3',   stroke: 2 },
    magazine:  { label: true,  indicator: 'fill', py: 'py-3',   stroke: 2, raised: true },
    seva:      { label: true,  indicator: 'pill', py: 'py-2.5', stroke: 1.9 },
  };
  const navCfg = NAV_CFG[uiVariant] || NAV_CFG.classic;
  const navItemCls = (on) => `flex flex-col items-center justify-center flex-1 ${navCfg.py} gap-1 transition-colors ${on ? 'text-primary' : 'text-text-muted'}`;
  // Icon wrapper reflects the active-indicator style of the chosen variant.
  const navIconWrap = (on) => {
    if (navCfg.indicator === 'fill') return `flex items-center justify-center ${navCfg.label ? 'h-7 w-12 rounded-xl' : 'h-10 w-10 rounded-full'} transition-all duration-200 ${on ? 'bg-primary text-white' : ''}`;
    if (navCfg.indicator === 'dot') return 'flex items-center justify-center h-6 w-10';
    if (navCfg.indicator === 'top') return 'flex items-center justify-center h-7 w-12';
    return `flex items-center justify-center h-7 w-12 rounded-xl transition-all duration-200 ${on ? 'bg-primary/10' : ''}`; // pill
  };

  // The Menu holds every nav item that isn't a primary tab — nothing is lost.
  const primaryIds = new Set(primaryMobile.map((i) => i.id));
  const moreItems = getAllNavItems(user, uiMode).filter((i) => !primaryIds.has(i.id));

  // Is the active page inside the "More" sheet?
  const moreActive = moreItems.some((i) => i.id === activePage);

  const navigate = (id) => { if (id === 'feed') clearNewFeed(); setActivePage(id); setMoreOpen(false); };

  const isDarkModeOn = isDarkMode;

  return (
    <>
      {/* ── Top Header — single row ────────────────────────────────────────────
          Light theme: white header, the logo sits directly (no chip), dark icons.
          Dark theme: flat dark surface; the light-background logo goes on a white
          chip so it stays readable. A saffron accent line runs along the bottom. */}
      <header className="sticky top-0 z-40 w-full bg-white text-[#0A2E52] shadow-sm border-b border-black/5 dark:bg-[#0B0C0E] dark:text-white dark:border-[#26292E]">
        <div className="relative flex items-center gap-2 px-3 py-2 sm:px-5 sm:py-2.5">
          {/* Left: sidebar toggle (desktop) + back + "Akshar Connect" wordmark text */}
          <button onClick={onToggleSidebar} title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden md:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#0A2E52]/70 hover:bg-black/5 dark:text-white/80 dark:hover:bg-white/10">
            {sidebarCollapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
          <button onClick={onBack} disabled={!canBack} title="Back"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#0A2E52]/90 hover:bg-black/5 dark:text-white/90 dark:hover:bg-white/10 disabled:opacity-25 disabled:cursor-not-allowed">
            <ArrowLeft className="h-5 w-5" />
          </button>
          {/* Brand: temple icon + "Akshar Connect" wordmark, left-aligned (tap → Home).
              Both the cropped temple-logo.png and the wordmark fill their boxes, so an
              equal box height gives equal visible heights. Dark mode: white chip. */}
          <button onClick={() => setActivePage('dashboard')} title="Akshar Connect — Home"
            className="z-10 flex min-w-0 shrink items-center gap-1.5 leading-none dark:rounded-xl dark:bg-white/95 dark:px-1.5 dark:py-1 sm:gap-2.5">
            <img src={`${import.meta.env.BASE_URL}images/temple-logo.png`} alt=""
              className="h-6 w-auto shrink-0 rounded-lg object-contain sm:h-9" />
            {/* The wordmark is very wide (~8:1); cap its width on phones so it can never
                run under the right-side icons. object-contain keeps temple+wordmark the
                same height until the cap kicks in on very narrow screens. */}
            <img src={`${import.meta.env.BASE_URL}images/wordmark.webp`} alt="Akshar Connect"
              className="h-6 w-auto max-w-[52vw] object-contain sm:h-9 sm:max-w-none" />
          </button>

          {/* Right: search + notifications + theme toggle (+ account/logout on desktop) */}
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            {/* Search: on phones the Home page's search bar is the entry point, so the
                header icon is desktop-only to give the brand room. */}
            <button onClick={() => setSearchOpen(true)} title="Search"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-[#0A2E52]/90 hover:bg-black/5 dark:text-white/90 dark:hover:bg-white/10">
              <Search className="h-5 w-5" />
            </button>
            <button onClick={() => window.dispatchEvent(new Event('ac-open-notifications'))} title="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl text-[#0A2E52]/90 hover:bg-black/5 dark:text-white/90 dark:hover:bg-white/10">
              <Bell className="h-5 w-5" />
              {hasNotifs && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[#FF5A3D] ring-2 ring-white dark:ring-[#0B0C0E]" />}
            </button>
            {/* Basic / Advanced switch — like the theme toggle, but for how much of
                the app is shown. Staff only. Desktop: a two-way pill here; on phones
                the switch lives in the Menu sheet (the header has no room). */}
            {onSetUiMode && (<>
              <div className="hidden lg:flex items-center rounded-full border border-black/10 bg-black/[0.04] p-0.5 text-[12px] font-bold dark:border-white/15 dark:bg-white/5" role="group" aria-label="Interface mode">
                {[['basic', '✨ Basic'], ['advanced', '⚙️ Advanced']].map(([m, label]) => (
                  <button key={m} onClick={() => onSetUiMode(m)} aria-pressed={uiMode === m}
                    title={m === 'basic' ? 'Simple view — only what you need' : 'Full app — every module'}
                    className={`rounded-full px-3 py-1.5 transition-colors ${uiMode === m ? 'bg-white text-[#0A2E52] shadow-sm dark:bg-white/90' : 'text-[#0A2E52]/60 hover:text-[#0A2E52] dark:text-white/60 dark:hover:text-white'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </>)}
            {/* Single theme toggle — shows the icon of the theme you'd switch TO
                (moon in light mode, sun in dark mode). */}
            <button onClick={toggleDarkMode} title={isDarkModeOn ? 'Switch to light theme' : 'Switch to dark theme'}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#0A2E52]/90 hover:bg-black/5 dark:text-white/90 dark:hover:bg-white/10">
              {isDarkModeOn ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <div className="hidden sm:flex items-center gap-1.5">
              <button onClick={() => setActivePage('account')} title="My Account"
                className="flex items-center gap-2 rounded-xl border border-black/10 bg-black/[0.04] px-3 py-1.5 hover:border-primary transition-colors dark:border-white/15 dark:bg-white/5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                  {user?.name?.[0] || 'U'}
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold text-[#0A2E52] leading-tight dark:text-white">{user?.name || 'User'}</p>
                  <span className={`inline-block text-[10px] font-bold ${isAdmin ? 'text-red-600 dark:text-red-300' : isSevak ? 'text-amber-600 dark:text-amber-300' : 'text-indigo-600 dark:text-indigo-300'}`}>{user?.role || 'Devotee'}</span>
                </div>
              </button>
              <button onClick={onLogout} title="Logout"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-300/60 bg-red-50 text-red-600 hover:bg-red-100 transition-colors dark:border-red-400/30 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25">
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
        {/* Saffron accent line along the bottom */}
        <div className="h-[2px] w-full bg-[#F6C9A0] dark:bg-orange-900" />
      </header>

      {/* A new version no longer reloads the app on its own — the user is asked
          first (see the "New version is ready" prompt in App.jsx), so nothing
          in-progress is lost. No thin auto-update bar here anymore. */}

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} user={user}
        onOpenDevotee={(id) => setActivePage('devotees', { openDevoteeId: id })}
        onNavigate={(page, params) => setActivePage(page, params)} />

      {/* Mobile bottom bar + Menu sheet are rendered via a portal on <body> so no
          transformed/animated ancestor can ever turn their `fixed` positioning into
          `absolute` (which made the bar scroll with the page on some phones). */}
      {createPortal(
      <>
      {/* ── Mobile Bottom Tab Bar ────────────────────────────────────────────── */}
      <div className={`md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border-light ${navCfg.raised ? 'shadow-[0_-6px_24px_rgba(0,0,0,0.14)]' : 'shadow-[0_-2px_16px_rgba(0,0,0,0.08)]'}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-stretch">

          {/* Primary tabs */}
          {primaryMobile.map(({ id, label, icon: Icon }) => {
            const active = activePage === id && !moreOpen;
            return (
              <button key={id} onClick={() => { setMoreOpen(false); setActivePage(id); }} className={`relative ${navItemCls(active)}`}>
                {navCfg.indicator === 'top' && <span className={`absolute top-0 h-0.5 w-8 rounded-full transition-colors ${active ? 'bg-primary' : 'bg-transparent'}`} />}
                <div className={navIconWrap(active)}>
                  <Icon className={navCfg.dense ? 'h-[18px] w-[18px]' : 'h-5 w-5'} strokeWidth={active ? navCfg.stroke + 0.6 : navCfg.stroke} />
                </div>
                {navCfg.label && <span className={`text-[10px] font-semibold flex items-center gap-1 ${active ? 'font-bold' : ''}`}>{navCfg.indicator === 'dot' && <span className={`h-1 w-1 rounded-full ${active ? 'bg-primary' : 'bg-transparent'}`} />}{label}</span>}
              </button>
            );
          })}

          {/* More button — always shown */}
          <button onClick={() => setMoreOpen((o) => !o)} className={`relative ${navItemCls(moreOpen || moreActive)}`}>
            {navCfg.indicator === 'top' && <span className={`absolute top-0 h-0.5 w-8 rounded-full transition-colors ${(moreOpen || moreActive) ? 'bg-primary' : 'bg-transparent'}`} />}
            <div className={navIconWrap(moreOpen || moreActive)}>
              {moreOpen ? <X className="h-5 w-5" strokeWidth={navCfg.stroke + 0.6} /> : <Menu className={navCfg.dense ? 'h-[18px] w-[18px]' : 'h-5 w-5'} strokeWidth={navCfg.stroke} />}
            </div>
            {navCfg.label && <span className={`text-[10px] font-semibold flex items-center gap-1 ${moreOpen || moreActive ? 'font-bold' : ''}`}>{navCfg.indicator === 'dot' && <span className={`h-1 w-1 rounded-full ${(moreOpen || moreActive) ? 'bg-primary' : 'bg-transparent'}`} />}Menu</span>}
          </button>
        </div>
      </div>

      {/* ── Full-screen Menu ─────────────────────────────────────────────────── */}
      {/* Opens as its OWN screen (not a popup), covering the whole viewport incl.
          the bottom bar, with every item shown as a tile so nothing is hidden
          behind a scroll. */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-[60] flex flex-col bg-bg-base"
          style={{
            paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)',
            transform: drag ? `translateY(${drag}px)` : undefined,
            transition: dragStart.current == null ? 'transform 0.2s ease' : 'none',
          }}>

          {/* Grab handle + "swipe down / tap to close" — the whole top strip is a
              big, easy close target (drag it down, or just tap it). */}
          <div className="shrink-0 cursor-pointer select-none bg-surface pt-2"
            onClick={() => setMoreOpen(false)}
            onTouchStart={onDragStart} onTouchMove={onDragMove} onTouchEnd={onDragEnd}
            onMouseDown={onDragStart} onMouseMove={onDragMove} onMouseUp={onDragEnd} onMouseLeave={onDragEnd}>
            <div className="mx-auto h-1 w-10 rounded-full bg-border-light" />
            <p className="py-1 text-center text-[10px] text-text-muted">Swipe down or tap here to close</p>
          </div>

          {/* Header: My Account + close */}
          <div className="mx-3 mb-1 flex shrink-0 items-center gap-3 rounded-xl border border-border-light bg-surface px-3 py-2.5">
            <button onClick={() => { setMoreOpen(false); navigate('account'); }} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">{user?.name?.[0] || 'U'}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold leading-tight text-text-main">{user?.name || 'User'}</p>
                <span className={`mt-0.5 inline-block rounded px-1.5 py-px text-[10px] font-medium ${isAdmin ? 'bg-red-50 text-red-600' : isSevak ? 'bg-orange-50 text-orange-700' : 'bg-slate-100 text-slate-600'}`}>{user?.role || 'Devotee'}</span>
              </div>
              <span className="text-[11px] text-text-muted">My Account ›</span>
            </button>
            <button onClick={() => setMoreOpen(false)} aria-label="Close menu" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border-light text-text-muted hover:bg-bg-base">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Tile grid — sized to fit on one screen (auto-rows share the height). */}
          <div className="mx-3 my-2 grid flex-1 content-start grid-cols-4 gap-x-1 gap-y-3 overflow-y-auto rounded-xl border border-border-light bg-surface p-3">
            {moreItems.map(({ id, label, icon: Icon, adminOnly }, i) => {
              const active = activePage === id;
              const tint = MENU_TINTS[i % MENU_TINTS.length];
              return (
                <button key={id} onClick={() => navigate(id)}
                  className="relative flex flex-col items-center gap-1 rounded-lg p-1 text-center">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${active ? 'bg-primary text-white' : tint}`}>
                    <Icon className="h-[18px] w-[18px]" />
                  </div>
                  <span className={`text-[10.5px] leading-tight ${active ? 'font-semibold text-primary' : 'text-text-main'}`}>{label}</span>
                  {id === 'feed' && hasNewFeed && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500" />}
                  {adminOnly && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />}
                </button>
              );
            })}
          </div>

          {/* Layout picker — each variant is a structurally different interface
              (section arrangement + component style), not just a recolour. */}
          <div className="shrink-0 border-t border-border-light bg-surface px-3 pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">Layout</p>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {UI_VARIANTS.map((v) => {
                const on = uiVariant === v.id;
                return (
                  <button key={v.id} onClick={() => pickVariant(v.id)} title={v.tag} aria-pressed={on}
                    className={`shrink-0 rounded-xl border px-3 py-2 text-left transition-colors ${on ? 'border-primary bg-primary/10' : 'border-border-light bg-bg-base hover:bg-border-light'}`}>
                    <span className={`block text-[12px] font-bold ${on ? 'text-primary' : 'text-text-main'}`}>{v.name}</span>
                    <span className="block text-[10px] text-text-muted">{v.tag}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme picker — each theme restyles the whole app (colour, font,
              shape, density). Light/dark stays a separate toggle below. */}
          <div className="shrink-0 border-t border-border-light bg-surface px-3 pt-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-text-muted">Theme</p>
            <div className="grid grid-cols-5 gap-2">
              {THEMES.map((t) => {
                const on = theme === t.id;
                return (
                  <button key={t.id} onClick={() => pickTheme(t.id)} title={`${t.name} — ${t.tag}`} aria-pressed={on}
                    className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 transition-colors ${on ? 'border-primary bg-primary/10' : 'border-border-light bg-bg-base hover:bg-border-light'}`}>
                    <span className="h-6 w-6 rounded-full border border-black/10 shadow-inner" style={{ background: t.swatch }} />
                    <span className={`text-[10px] leading-tight ${on ? 'font-semibold text-primary' : 'text-text-main'}`}>{t.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer: theme, refresh, sign out. Refresh = tap to refresh, hold 1.5s
              to clear cache & hard-reload (this is where the header ⟳ moved to). */}
          {onSetUiMode && (
            <div className="flex shrink-0 items-center gap-2 border-t border-border-light bg-surface px-3 pt-3">
              {[['basic', '✨ Basic', 'Simple view'], ['advanced', '⚙️ Advanced', 'Full app']].map(([m, label, sub]) => (
                <button key={m} onClick={() => { onSetUiMode(m); setMoreOpen(false); }}
                  className={`flex flex-1 flex-col items-center rounded-xl border px-3 py-2 text-sm font-bold ${uiMode === m ? 'border-primary bg-primary/10 text-primary' : 'border-border-light bg-bg-base text-text-main hover:bg-border-light'}`}>
                  {label}<span className="text-[10px] font-semibold text-text-muted">{sub}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flex shrink-0 items-center gap-2 border-t border-border-light bg-surface px-3 py-3">
            <button onClick={toggleDarkMode}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-border-light bg-bg-base px-3 py-2.5 text-[12.5px] font-medium text-text-main hover:bg-border-light">
              {isDarkModeOn ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4 text-indigo-400" />}
              {isDarkModeOn ? 'Light' : 'Dark'}
            </button>
            <button
              onClick={() => { setMoreOpen(false); onRefresh?.(); }}
              onMouseDown={startLongPress} onMouseUp={cancelLongPress} onMouseLeave={cancelLongPress}
              onTouchStart={startLongPress} onTouchEnd={cancelLongPress}
              title="Refresh · Hold 1.5 s to clear cache & hard-reload"
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl border bg-bg-base px-3 py-2.5 text-[12.5px] font-medium text-text-main hover:bg-border-light ${updateAvailable ? 'border-amber-400 text-amber-600 dark:text-amber-400' : 'border-border-light'}`}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''} ${updateAvailable ? 'text-amber-500' : ''}`} />
              {updateAvailable ? 'Update' : 'Refresh'}
            </button>
            <button onClick={() => { setMoreOpen(false); onLogout(); }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-[12.5px] font-medium text-red-500 hover:bg-red-100 dark:border-red-900 dark:bg-red-950">
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>

          {/* Big, thumb-reachable Close — no need to reach the top-right ✕. */}
          <button onClick={() => setMoreOpen(false)}
            className="mx-3 mb-3 flex shrink-0 items-center justify-center gap-2 rounded-xl border border-border-light bg-surface py-2.5 text-[12.5px] font-medium text-text-main active:scale-[0.99]">
            <X className="h-4 w-4" /> Close menu
          </button>
        </div>
      )}
      </>,
      document.body)}
    </>
  );
}
