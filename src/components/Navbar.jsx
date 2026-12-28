import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Search,
  Bell,
  User,
  Users,
} from 'lucide-react';
import { getAllNavItems, getPrimaryMobile, getNavGroups } from '../utils/navItems';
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
    const isToday = (iso) => { try { return new Date(iso).toDateString() === new Date().toDateString(); } catch { return false; } };
    const check = () => {
      try {
        const read = dataService.getReadNotifIds?.() || new Set();
        // Only today's unread push notifications light the bell — the list is
        // wiped at midnight, so yesterday's never carry over.
        const anns = (dataService.getCachedAnnouncements?.() || []).filter((a) => isToday(a.createdOn) && !read.has(String(a.id)));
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

  // The logged-in user's own profile photo (from their devotee record), for the
  // Menu profile card. Empty string → a default avatar is shown instead.
  const myPhoto = useMemo(() => {
    try {
      const list = dataService.getDevotees?.() || [];
      const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
      const me = (user?.devoteeId && list.find((d) => d.id === user.devoteeId))
        || (user?.mobile && list.find((d) => last10(d.mobile) === last10(user.mobile)));
      return me?.photo || me?.avatar || user?.photo || '';
    } catch { return ''; }
  }, [user]);

  // Akshar One (nav style #8 — minimal underline): active tab marked by a saffron
  // bar along the TOP of the tab + saffron icon/label. No filled pill.
  const navCfg = { label: true, indicator: 'top', py: 'py-1.5', stroke: 1.9 };
  // Desktop: flat horizontal underline nav (replaces the left sidebar).
  const desktopNav = getNavGroups(user, uiMode).flatMap((g) => g.items);
  const navItemCls = (on) => `flex flex-col items-center justify-center flex-1 ${navCfg.py} gap-1 transition-colors ${on ? 'text-primary' : 'text-text-muted'}`;
  // Active tab: icon sits in a filled saffron rounded pill with a soft glow.
  const navIconWrap = (on) => {
    if (navCfg.indicator === 'fill') return `flex items-center justify-center h-8 w-14 rounded-2xl transition-all duration-200 ${on ? 'bg-primary text-white shadow-md shadow-primary/30' : ''}`;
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
          {/* Left: back + "Akshar Connect" wordmark text */}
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
              <div className="hidden md:flex items-center rounded-full border border-black/10 bg-black/[0.04] p-0.5 text-[12px] font-bold dark:border-white/15 dark:bg-white/5" role="group" aria-label="Interface mode">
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
        {/* ── Desktop horizontal underline nav (nav style #8) — replaces the left
            sidebar. Scrolls horizontally if the modules overflow. Mobile uses the
            bottom bar instead. ─────────────────────────────────────────────── */}
        <nav className="hidden md:block border-t border-black/5 dark:border-white/10">
          <div className="flex items-stretch gap-0.5 overflow-x-auto px-3 sm:px-5 no-scrollbar">
            {desktopNav.map(({ id, label, icon: Icon, adminOnly }) => {
              const on = activePage === id;
              return (
                <button key={id} onClick={() => navigate(id)}
                  className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-bold transition-colors ${on ? 'border-primary text-text-main' : 'border-transparent text-text-muted hover:text-text-main'}`}>
                  <Icon className={`h-[17px] w-[17px] ${on ? 'text-primary' : ''}`} strokeWidth={on ? 2.4 : 2} />
                  {label}
                  {id === 'feed' && hasNewFeed && !on && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                  {adminOnly && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
                </button>
              );
            })}
          </div>
        </nav>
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
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border-light shadow-[0_-2px_12px_rgba(80,50,20,0.06)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-stretch px-1">

          {/* Primary tabs */}
          {primaryMobile.map(({ id, label, icon: Icon }) => {
            const active = activePage === id && !moreOpen;
            return (
              <button key={id} onClick={() => { setMoreOpen(false); setActivePage(id); }} className={`relative ${navItemCls(active)}`}>
                {navCfg.indicator === 'top' && <span className={`absolute top-0 left-2.5 right-2.5 h-[2px] rounded-full transition-colors ${active ? 'bg-primary' : 'bg-transparent'}`} />}
                <div className={navIconWrap(active)}>
                  <Icon className={navCfg.dense ? 'h-[18px] w-[18px]' : 'h-5 w-5'} strokeWidth={active ? navCfg.stroke + 0.6 : navCfg.stroke} />
                </div>
                {navCfg.label && <span className={`text-[10px] font-semibold flex items-center gap-1 ${active ? 'font-bold' : ''}`}>{navCfg.indicator === 'dot' && <span className={`h-1 w-1 rounded-full ${active ? 'bg-primary' : 'bg-transparent'}`} />}{label}</span>}
              </button>
            );
          })}

          {/* More button — always shown */}
          <button onClick={() => setMoreOpen((o) => !o)} className={`relative ${navItemCls(moreOpen || moreActive)}`}>
            {navCfg.indicator === 'top' && <span className={`absolute top-0 left-2.5 right-2.5 h-[2px] rounded-full transition-colors ${(moreOpen || moreActive) ? 'bg-primary' : 'bg-transparent'}`} />}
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

          {moreItems.length > 0 ? (<>
          {/* Header: My Account + close */}
          <div className="mx-3 mb-1 flex shrink-0 items-center gap-3 rounded-xl border border-border-light bg-surface px-3 py-2.5">
            <button onClick={() => { setMoreOpen(false); navigate('account'); }} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-semibold text-white">{myPhoto ? <img src={myPhoto} alt="" className="h-full w-full object-cover" /> : (user?.name?.[0] || 'U')}</div>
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
          </>) : (
          /* No extra modules (Basic view) → a rich profile card instead of a blank grid. */
          <div className="relative mx-3 my-2 flex flex-1 flex-col items-center justify-center overflow-y-auto rounded-3xl border border-border-light bg-gradient-to-b from-primary/[0.07] via-surface to-surface p-6 text-center">
            <button onClick={() => setMoreOpen(false)} aria-label="Close menu" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg border border-border-light bg-surface/70 text-text-muted hover:bg-bg-base">
              <X className="h-5 w-5" />
            </button>
            {/* Avatar: real photo if we have one, else a friendly default on a saffron gradient. */}
            <div className="relative mb-4">
              <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-primary to-amber-400 opacity-80 blur-[3px]" />
              <div className="relative h-28 w-28 overflow-hidden rounded-full shadow-xl shadow-primary/20 ring-4 ring-surface">
                {myPhoto
                  ? <img src={myPhoto} alt={user?.name || ''} className="h-full w-full object-cover" />
                  : <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary to-amber-400">
                      <svg viewBox="0 0 64 64" className="h-16 w-16 text-white/95" fill="currentColor"><circle cx="32" cy="23" r="11" /><path d="M12 55c0-11.5 9-19.5 20-19.5s20 8 20 19.5z" /></svg>
                    </div>}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 grid h-9 w-9 place-items-center rounded-full bg-surface text-lg shadow-md ring-1 ring-border-light">🙏</span>
            </div>
            <h2 className="font-display text-xl font-black tracking-tight text-text-main">{user?.name || 'User'}</h2>
            <span className={`mt-1.5 inline-block rounded-full px-3 py-0.5 text-[11px] font-bold ${isAdmin ? 'bg-red-50 text-red-600' : isSevak ? 'bg-orange-50 text-orange-700' : 'bg-indigo-50 text-indigo-600'}`}>{user?.role || 'Devotee'}</span>
            <p className="mt-2 text-[12px] font-semibold text-text-muted">Jai Swaminarayan 🙏</p>
            <div className="mt-6 flex w-full max-w-[290px] flex-col gap-2.5">
              <button onClick={() => navigate('account')} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[13.5px] font-bold text-white shadow-md shadow-primary/30 transition-transform active:scale-[0.98]"><User className="h-4 w-4" /> My Profile</button>
              <button onClick={() => navigate('dashboard')} className="flex items-center justify-center gap-2 rounded-xl border border-border-light bg-surface px-4 py-3 text-[13.5px] font-bold text-text-main transition-transform active:scale-[0.98]"><Users className="h-4 w-4 text-primary" /> My Devotees</button>
            </div>
          </div>
          )}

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
