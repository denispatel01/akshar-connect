import React, { useState, useEffect, useRef, useLayoutEffect, lazy, Suspense } from 'react';
import Navbar from './components/Navbar';
import GlobalInputClear from './components/GlobalInputClear';
// Eager: the first screens a user sees on open (login + home) and the tiny
// "coming soon" placeholder — loading these instantly keeps startup fast.
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ComingSoonPage from './pages/ComingSoonPage';
const BasicDevoteesPage = lazy(() => import('./pages/BasicDevoteesPage'));
import { getUiMode, setUiMode as saveUiMode, uiModeApplies } from './utils/uiMode';
// Lazy: every other page is code-split into its own chunk and fetched only when
// the user opens it, so the initial bundle (and app-open time) stays small.
const DevoteesPage = lazy(() => import('./pages/DevoteesPage'));
const FollowupsPage = lazy(() => import('./pages/FollowupsPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const BulkTagPage = lazy(() => import('./pages/BulkTagPage'));
const FamilyTagPage = lazy(() => import('./pages/FamilyTagPage'));
const GhariPage = lazy(() => import('./pages/GhariPage'));
const GhariLeadersPage = lazy(() => import('./pages/GhariLeadersPage'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));
const BusPage = lazy(() => import('./pages/BusPage'));
const RegistrationPage = lazy(() => import('./pages/RegistrationPage'));
const SevaRoutePage = lazy(() => import('./pages/SevaRoutePage'));
const BalSabhaPlanPage = lazy(() => import('./pages/BalSabhaPlanPage'));
const DoctorsPage = lazy(() => import('./pages/DoctorsPage'));
const AppUsagePage = lazy(() => import('./pages/AppUsagePage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const ActivityPage = lazy(() => import('./pages/ActivityPage'));
const SwadhyayPage = lazy(() => import('./pages/SwadhyayPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const DataQualityPage = lazy(() => import('./pages/DataQualityPage'));
const FeedPage = lazy(() => import('./pages/FeedPage'));
const EmailPage = lazy(() => import('./pages/EmailPage'));
const VatoPage = lazy(() => import('./pages/VatoPage'));
const AttendancePage = lazy(() => import('./pages/AttendancePage'));
const KaryakartaStatsPage = lazy(() => import('./pages/KaryakartaStatsPage'));
import Footer from './components/Footer';
import ScrollHelper from './components/ScrollHelper';
import ErrorBoundary from './components/ErrorBoundary';
import NotificationsPopup from './components/NotificationsPopup';
import { dataService } from './services/dataService';
import { initPush } from './services/pushService';
import { installProperCase } from './utils/properCase';
import { RefreshCw } from 'lucide-react';
import { GestureLayer, useSwipeNav } from './components/Gestures';
import { getPrimaryMobile } from './utils/navItems';

// Shown briefly while a lazily-loaded page's chunk is fetched (usually a flash on
// first open of that page, then cached). Kept minimal so it never feels heavy.
function PageLoading() {
  return (
    <div className="flex items-center justify-center py-24 text-text-muted">
      <span className="h-7 w-7 animate-spin rounded-full border-[3px] border-border-light border-t-primary" />
    </div>
  );
}

export default function App() {
  // Restore the saved session synchronously so a returning user goes straight
  // to the app — no re-login, no flash of the sign-in screen.
  const [user, setUser] = useState(() => dataService.getCurrentSession());
  // "View as" — an Admin can preview the app as another user (their role, menus
  // and screens). The real `user` stays the signed-in admin (backend auth and the
  // Exit control use it); `effectiveUser` is what the UI renders as. Only an Admin
  // can start it, and a persistent banner makes the impersonation impossible to miss.
  const [viewAs, setViewAs] = useState(null);
  const realIsAdmin = String(user?.role || '').trim().toLowerCase() === 'admin';
  const effectiveUser = (realIsAdmin && viewAs) ? viewAs : user;
  const startViewAs = (u) => { if (realIsAdmin && u) { setViewAs(u); setActivePage('dashboard'); setHistory([]); try { dataService.breadcrumb(`view-as ${u.name}`); } catch (e) {} } };
  const exitViewAs = () => { setViewAs(null); setActivePage('dashboard'); setHistory([]); };
  // Deep-link from a push notification: ?n=<page> opens that section on launch.
  const initialPage = (() => {
    try {
      const n = new URLSearchParams(window.location.search).get('n');
      const allowed = ['vato', 'feed', 'swadhyay', 'calendar', 'devotees', 'dashboard', 'bus', 'followups'];
      if (n && allowed.includes(n)) {
        // Clean the URL so a later refresh doesn't re-trigger it.
        try { window.history.replaceState({}, '', window.location.pathname); } catch (e) {}
        return n;
      }
    } catch (e) {}
    return 'dashboard';
  })();
  const [activePage, setActivePage] = useState(initialPage);
  // Basic / Advanced UI mode for whoever the UI is rendering as (Sevak → Basic by
  // default, Admin → Advanced). Re-read whenever that person changes (login,
  // logout, View-as), and remembered per user when they flip it.
  const [uiMode, setUiModeState] = useState(() => getUiMode(effectiveUser));
  useEffect(() => { setUiModeState(getUiMode(effectiveUser)); }, [effectiveUser?.mobile, effectiveUser?.role, effectiveUser?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  const changeUiMode = (m) => {
    // While an Admin is "viewing as" someone, flip the preview only — don't save it
    // onto the other person's device preference.
    if (!(realIsAdmin && viewAs)) saveUiMode(effectiveUser, m);
    setUiModeState(m);
    // Basic is a single screen (My Devotees) — land on it.
    if (m === 'basic') navigate('dashboard');
    try { dataService.breadcrumb(`ui-mode ${m}`); } catch (e) {}
  };
  const isBasic = uiMode === 'basic' && uiModeApplies(effectiveUser);
  // Home → "Start calling" opens that drive directly in Follow-up.
  const [followupEventId, setFollowupEventId] = useState(null);
  // Register for push on launch when a session is already restored.
  useEffect(() => { if (user) { try { initPush(user); } catch (e) {} } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // iOS push deep-link recovery. On iOS the notificationclick target URL is
  // dropped when the PWA was killed — iOS reopens the app at start_url, losing
  // ?n=. The service worker instead stashes the target section in the Cache API;
  // read it here on boot and route there. We poll briefly because the app launch
  // and the SW's click handler race, and only honor a FRESH stash (< 60s) so an
  // old tap can't hijack a normal open.
  useEffect(() => {
    let cancelled = false;
    const allowed = ['vato', 'feed', 'swadhyay', 'calendar', 'devotees', 'dashboard', 'bus', 'followups'];
    const tryRead = async () => {
      try {
        if (!('caches' in window)) return true; // nothing to read, stop
        const cache = await caches.open('ac-deeplink');
        const res = await cache.match('pending');
        if (!res) return false; // not written yet — keep polling
        const { page, ts } = await res.json();
        await cache.delete('pending');
        if (!cancelled && page && allowed.includes(page) && (Date.now() - ts) < 60000) {
          setActivePage(page);
        }
        return true;
      } catch (e) { return true; }
    };
    (async () => {
      for (let i = 0; i < 8 && !cancelled; i++) {
        if (await tryRead()) return;
        await new Promise(r => setTimeout(r, 300));
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // App-wide: tidy text inputs to proper case on blur (skips email/PIN/number/
  // search/date inputs, textareas, and any field marked data-nocase).
  useEffect(() => installProperCase(), []);

  // Non-blocking "loading" awareness: a thin top bar shows during a manual refresh
  // and briefly whenever the page changes, so the user knows something is loading
  // without being blocked from interacting.
  const [navPulse, setNavPulse] = useState(false);
  useEffect(() => {
    setNavPulse(true);
    const t = setTimeout(() => setNavPulse(false), 700);
    return () => clearTimeout(t);
  }, [activePage]);
  // App-wide data-loading indicator: any in-flight backend request keeps the thin
  // top bar visible (non-blocking — the user can keep interacting). Driven by the
  // 'ac-loading' event dispatched from dataService's api() in-flight counter.
  const [dataLoading, setDataLoading] = useState(false);
  useEffect(() => {
    const onLoading = (e) => setDataLoading(!!e?.detail?.loading);
    window.addEventListener('ac-loading', onLoading);
    return () => window.removeEventListener('ac-loading', onLoading);
  }, []);
  const [history, setHistory] = useState([]);        // stack of previous pages (for Back)
  const [refreshKey, setRefreshKey] = useState(0);    // bump to remount pages after refresh
  const [refreshing, setRefreshing] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateDeferred, setUpdateDeferred] = useState(false);

  // A new app version is ready (announced by main.jsx). We NEVER reload on our own
  // — the user picks "Refresh now" or "Later" so nothing in-progress is lost.
  useEffect(() => {
    const on = () => setUpdateAvailable(true);
    window.addEventListener('ac-update-ready', on);
    return () => window.removeEventListener('ac-update-ready', on);
  }, []);
  const applyUpdate = () => {
    // Make "Refresh now" ALWAYS work. We ask the waiting service worker to activate
    // (so the reload serves the new build) AND guarantee a reload ourselves:
    //  • reload the moment the new worker takes control (controllerchange), and
    //  • a timeout fallback reloads anyway if that event is missed or suppressed —
    //    e.g. the 15s loop-guard in main.jsx after a recent reload, which otherwise
    //    left the button doing nothing on a second press.
    let done = false;
    const go = () => { if (done) return; done = true; try { window.location.reload(); } catch (e) {} };
    try { navigator.serviceWorker && navigator.serviceWorker.addEventListener('controllerchange', go, { once: true }); } catch (e) {}
    try { if (typeof window.__acApplyUpdate === 'function') window.__acApplyUpdate(); } catch (e) {}
    setTimeout(go, 1500);
  };

  // Passive flag only — the service worker auto-updates and reloads itself from
  // main.jsx (loop-guarded there). We do NOT trigger skip-waiting/reloads here, to
  // avoid compounding into a refresh loop.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      if (reg.waiting) { setUpdateAvailable(true); return; }
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) setUpdateAvailable(true);
        });
      });
    });
  }, []);
  /** Set from dashboard stat cards: total | ambrish | families | birthdays */
  const [devoteesPreset, setDevoteesPreset] = useState(null);
  const [filterPreset, setFilterPreset] = useState(null);
  const [openDevoteeId, setOpenDevoteeId] = useState(null);
  // The desktop scroll happens inside this content column (not the window), so
  // every navigation resets BOTH so a new page always opens at the top.
  const scrollRef = useRef(null);
  const mainSwipeRef = useRef(null);
  const scrollTopNow = () => {
    try { window.scrollTo(0, 0); document.scrollingElement && (document.scrollingElement.scrollTop = 0); } catch { /* noop */ }
    try { if (scrollRef.current) scrollRef.current.scrollTop = 0; } catch { /* noop */ }
  };
  // After a page swap re-renders, pin the content column back to the top (the
  // in-navigate reset runs before the new, shorter page has laid out).
  useLayoutEffect(() => { scrollTopNow(); }, [activePage]);

  // NOTE: the background live-refresh (ac-data-refreshed) intentionally does NOT
  // bump refreshKey anymore — remounting the active page here wiped the user's
  // in-progress search/scroll ~2s after opening (#147). Pages that need the fresh
  // data listen for 'ac-data-refreshed' themselves and re-read in place, so state
  // (search, filters) is preserved. refreshKey is now only bumped by a manual
  // pull-to-refresh / refresh button, which the user initiates on purpose.

  // Navigate with history tracking
  const navigate = (page, options) => {
    // Always jump back to the top — lets Home/logo act as a "scroll to top"
    // even when you're already on that page.
    scrollTopNow();
    if (page === activePage && !options?.devoteesPreset && !options?.openDevoteeId && !options?.filterPreset) return;
    if (page !== activePage) {
      try { dataService.breadcrumb(`open ${page}`); } catch (e) {}
      setHistory((h) => [...h, activePage]);
      setActivePage(page);
    }
    if (page === 'followups') setFollowupEventId(options?.eventId || null);
    if (page === 'devotees') {
      if (options?.openDevoteeId) setOpenDevoteeId(options.openDevoteeId);
      if (options?.devoteesPreset) setDevoteesPreset(options.devoteesPreset);
      else if (!options?.keepDevoteesPreset) setDevoteesPreset(null);

      if (options?.filterPreset) setFilterPreset(options.filterPreset);
      else if (!options?.keepFilterPreset) setFilterPreset(null);
    }
  };

  const goBack = () => {
    setHistory((h) => {
      if (!h.length) return h;
      setActivePage(h[h.length - 1]);
      return h.slice(0, -1);
    });
  };

  // Swipe left/right on the page → next/previous bottom-bar page; from any
  // other page a right-swipe goes back. (Profile tabs have their own swipe.)
  const swipeOrder = getPrimaryMobile(effectiveUser, isBasic ? 'basic' : 'advanced').map(i => i.id);
  useSwipeNav(mainSwipeRef, { order: swipeOrder, active: activePage === 'devotees' && isBasic ? 'dashboard' : activePage, onGo: navigate, onBack: history.length ? goBack : undefined });

  const refresh = async () => {
    setRefreshing(true);
    try { await dataService.bootstrap(); }
    finally { setRefreshing(false); setRefreshKey((k) => k + 1); }
  };

  // Clear all SW caches and hard-reload — equivalent to "Empty Cache & Hard Reload"
  const hardRefresh = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } finally {
      window.location.reload(true);
    }
  };

  // Pull to refresh tracking. Kept in a ref (not state) so a touch anywhere in the
  // app does NOT re-render the whole tree — that re-render was swallowing the first
  // taps, so a button needed several presses before one registered.
  const touchStartRef = useRef(0);

  const handleTouchStart = (e) => { touchStartRef.current = e.touches[0].clientY; };
  const handleTouchEnd = (e) => {
    const ts = touchStartRef.current;
    if (ts === 0) return;
    const touchEnd = e.changedTouches[0].clientY;
    if (touchEnd - ts > 100 && window.scrollY === 0 && !refreshing) {
      refresh();
    }
    touchStartRef.current = 0;
  };

  const handleLoginSuccess = (userObj) => {
    setUser(userObj);
    setActivePage('dashboard');
    setHistory([]);
    try { initPush(userObj); } catch (e) { /* non-native / no plugin */ }
  };

  const handleLogout = () => {
    dataService.logout();
    setUser(null);
    setHistory([]);
    setActivePage('dashboard');
  };

  // Desktop sidebar collapse — remembered across sessions.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('ac-sidebar-collapsed') === 'true'; } catch (e) { return false; }
  });
  const toggleSidebar = () => setSidebarCollapsed((c) => {
    const next = !c;
    try { localStorage.setItem('ac-sidebar-collapsed', String(next)); } catch (e) {}
    return next;
  });

  // Dark Mode Toggle
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('ac-dark-mode') === 'true';
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('ac-dark-mode', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('ac-dark-mode', 'false');
    }
  }, [isDarkMode]);

  if (!user) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  // On PC (md+) the shell is a fixed-height column with an internally scrolling
  // <main>, so the header + sidebar stay put while only the page content scrolls.
  // On mobile the layout is unchanged: the window scrolls and the header is sticky.
  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden bg-bg-base flex flex-col font-sans transition-colors duration-200" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      {/* Non-blocking top loading bar */}
      <div className={`pointer-events-none fixed inset-x-0 top-0 z-[60] h-1 overflow-hidden bg-primary/10 transition-opacity duration-200 ${(refreshing || navPulse || dataLoading) ? 'opacity-100' : 'opacity-0'}`}>
        <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent" style={{ animation: 'ac-progress 0.9s linear infinite' }} />
      </div>
      {/* View-as banner — always visible while impersonating, with a one-tap exit. */}
      {viewAs && realIsAdmin && (
        <div className="sticky top-0 z-[55] flex items-center justify-center gap-2 bg-indigo-600 px-4 py-1.5 text-center text-[12px] font-bold text-white">
          <span>👁️ Viewing as <b>{viewAs.name}</b> ({viewAs.role}) — changes you make are saved as yourself.</span>
          <button onClick={exitViewAs} className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-black hover:bg-white/30">Exit</button>
        </div>
      )}
      <NotificationsPopup user={effectiveUser} onNavigate={navigate} />
      <GlobalInputClear />
      <GestureLayer />
      <Navbar
        activePage={activePage}
        setActivePage={navigate}
        user={effectiveUser}
        onLogout={handleLogout}
        onBack={goBack}
        canBack={history.length > 0}
        onRefresh={refresh}
        refreshing={refreshing}
        isDarkMode={isDarkMode}
        toggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        updateAvailable={updateAvailable}
        onHardRefresh={hardRefresh}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={toggleSidebar}
        uiMode={isBasic ? 'basic' : 'advanced'}
        onSetUiMode={uiModeApplies(effectiveUser) ? changeUiMode : undefined}
      />

      {/* App shell (nav style #8): the horizontal underline nav lives in the header
          (desktop) / the bottom bar (mobile), so the content column is full-width. */}
      <div className="flex flex-1 min-h-0">
        {/* Content column — full width; the top underline nav handles desktop nav. */}
        <div ref={scrollRef} className="flex-1 flex flex-col min-w-0 min-h-0 md:overflow-y-auto">
      <main ref={mainSwipeRef} className="flex-1 pb-24 sm:pb-12 animate-fade-in transition-all duration-300" key={`${activePage}-${refreshKey}`}>
        <ErrorBoundary key={activePage} page={activePage}>
        <Suspense fallback={<PageLoading />}>
        {/* Basic mode is ONE screen: the sevak's devotees + reach dashboard. */}
        {(activePage === 'dashboard' || activePage === 'devotees') && isBasic && (
          <BasicDevoteesPage user={effectiveUser} openDevoteeId={openDevoteeId} onClearOpenDevotee={() => setOpenDevoteeId(null)} onSetUiMode={changeUiMode} onNavigate={navigate} />
        )}
        {activePage === 'dashboard' && !isBasic && <DashboardPage setActivePage={navigate} user={effectiveUser} refreshing={refreshing} />}
        {((activePage === 'devotees' && !isBasic) || activePage === 'family') && (
          <DevoteesPage
            key={activePage}
            user={effectiveUser}
            familyView={activePage === 'family'}
            devoteesPreset={devoteesPreset}
            filterPreset={filterPreset}
            onClearDevoteesPreset={() => setDevoteesPreset(null)}
            openDevoteeId={openDevoteeId}
            onClearOpenDevotee={() => setOpenDevoteeId(null)}
            refreshing={refreshing}
          />
        )}
        {activePage === 'followups' && <FollowupsPage user={effectiveUser} refreshing={refreshing} openEventId={followupEventId} />}
        {activePage === 'email' && <EmailPage user={effectiveUser} />}
        {activePage === 'admin' && <AdminPage user={effectiveUser} onViewAs={startViewAs} />}
        {activePage === 'sabhas' && <ComingSoonPage title="Events & Attendance" />}
        {activePage === 'qr-scanner' && <ComingSoonPage title="QR Scanner" />}
        {activePage === 'reports' && <ReportsPage setActivePage={navigate} />}
        {activePage === 'bulk-tags' && <BulkTagPage user={effectiveUser} />}
        {activePage === 'family-tags' && <FamilyTagPage user={effectiveUser} />}
        {activePage === 'ghari' && <GhariPage user={effectiveUser} />}
        {activePage === 'mandal-leaders' && <GhariLeadersPage user={effectiveUser} refreshing={refreshing} />}
        {activePage === 'leaderboard' && <LeaderboardPage user={effectiveUser} />}
        {activePage === 'bus' && <BusPage user={effectiveUser} />}
        {activePage === 'samaiyo' && <RegistrationPage user={effectiveUser} />}
        {activePage === 'seva-route' && <SevaRoutePage user={effectiveUser} />}
        {activePage === 'bal-sabha' && <BalSabhaPlanPage user={effectiveUser} />}
        {activePage === 'doctors' && <DoctorsPage user={effectiveUser} />}
        {activePage === 'app-usage' && <AppUsagePage user={effectiveUser} />}
        {activePage === 'swadhyay' && <SwadhyayPage user={effectiveUser} />}
        {/* Seva is merged into the Calendar — keep the route as a redirect for any
            existing links/bookmarks so nothing breaks. */}
        {(activePage === 'calendar' || activePage === 'seva') && <CalendarPage user={effectiveUser} />}
        {activePage === 'feed' && <FeedPage user={effectiveUser} />}
        {activePage === 'vato' && <VatoPage user={effectiveUser} />}
        {activePage === 'attendance' && <AttendancePage user={effectiveUser} />}
        {activePage === 'kk-stats' && <KaryakartaStatsPage user={effectiveUser} setActivePage={navigate} />}
        {activePage === 'data' && <DataQualityPage user={effectiveUser} setActivePage={navigate} />}
        {activePage === 'account' && <AccountPage user={effectiveUser} setActivePage={navigate} />}
        {activePage === 'activity' && <ActivityPage user={effectiveUser} />}
        </Suspense>
        </ErrorBoundary>
      </main>

          <Footer />
        </div>
      </div>
      <ScrollHelper />

      {/* New-version prompt — never auto-reloads. The user chooses when to refresh
          so in-progress work (e.g. assigning leaders) is never lost. "Later"
          collapses this to a small corner button they can tap anytime. */}
      {updateAvailable && !updateDeferred && (
        <div className="fixed inset-x-0 bottom-20 sm:bottom-6 z-[120] px-3 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-border-light bg-surface shadow-2xl p-3 flex items-center gap-3">
            <span className="grid place-items-center h-9 w-9 rounded-xl bg-primary/15 text-primary shrink-0">
              <RefreshCw className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text-main leading-tight">A new version is ready</p>
              <p className="text-xs text-text-muted">Refresh when you're done with your current work.</p>
            </div>
            <button onClick={() => setUpdateDeferred(true)}
              className="h-9 px-3 rounded-lg border border-border-light text-text-main text-sm font-medium hover:bg-surface-hover shrink-0">
              Later
            </button>
            <button onClick={applyUpdate}
              className="h-9 px-3 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary-hover shrink-0">
              Refresh now
            </button>
          </div>
        </div>
      )}
      {updateAvailable && updateDeferred && (
        <button onClick={applyUpdate} title="Refresh to the new version"
          className="fixed bottom-20 right-3 sm:bottom-6 sm:right-6 z-[120] inline-flex items-center gap-1.5 h-10 px-3 rounded-full bg-primary text-white text-sm font-medium shadow-2xl hover:bg-primary-hover">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      )}
    </div>
  );
}
