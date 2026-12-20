import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import { getNavGroups } from '../utils/navItems';
import { THEMES, getTheme, setTheme } from '../utils/theme';
import { UI_VARIANTS, getUiVariant, setUiVariant } from '../utils/uiVariant';
import { useNewFeed } from '../utils/useNewFeed';

/**
 * Desktop-only left sidebar — the "real desktop app" navigation. Hidden on mobile
 * (<md), where the bottom tab bar + Menu sheet in Navbar handle navigation instead.
 *
 * Two widths: expanded (icons + labels, grouped) and collapsed (icon rail with
 * hover tooltips). The collapse state is owned by App and toggled from the header
 * hamburger, so the main content can reserve the matching left space.
 */
export default function Sidebar({ activePage, setActivePage, user, onLogout, collapsed, uiMode = 'advanced', onSetUiMode }) {
  const [theme, setThemeState] = useState(getTheme());
  const pickTheme = (id) => setThemeState(setTheme(id));
  const [uiVariant, setUiVariantState] = useState(getUiVariant());
  const pickVariant = (id) => setUiVariantState(setUiVariant(id));
  // Per-variant active nav-item style (theme-tokenised, no hardcoded orange).
  const SIDE_ACTIVE = {
    classic:   'bg-primary text-white shadow-md shadow-primary/30',
    magazine:  'bg-primary text-white shadow-md shadow-primary/30',
    dashboard: 'bg-primary/10 text-primary border-l-2 border-primary rounded-l-sm',
    list:      'bg-primary/10 text-primary',
    minimal:   'bg-primary/5 text-primary',
    seva:      'bg-primary/10 text-primary',
  };
  const sideActiveCls = SIDE_ACTIVE[uiVariant] || SIDE_ACTIVE.classic;
  const sideActiveIcon = (uiVariant === 'classic' || uiVariant === 'magazine') ? 'text-white' : 'text-primary';
  const groups = getNavGroups(user, uiMode);
  const [hasNewFeed, clearNewFeed] = useNewFeed();

  const isAdmin = user?.role === 'Admin';
  const isSevak = user?.role === 'Sevak';
  const roleColor = isAdmin ? 'text-red-500' : isSevak ? 'text-amber-600' : 'text-indigo-500';

  const navigate = (id) => { if (id === 'feed') clearNewFeed(); setActivePage(id); };

  return (
    <aside
      className={`hidden md:flex flex-col border-r border-border-light bg-surface
        fixed left-0 top-[72px] bottom-0 z-30 transition-[width] duration-200 ease-out
        ${collapsed ? 'w-[72px]' : 'w-60'}`}
    >
      {/* Nav groups — scrolls independently of the page content */}
      <nav className="flex-1 overflow-y-auto overscroll-contain px-2.5 py-3">
        {groups.map((group) => (
          <div key={group.label} className="mb-1">
            {!collapsed && (
              <p className="px-3 pt-3 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-text-muted/70">
                {group.label}
              </p>
            )}
            {collapsed && <div className="my-2 mx-3 h-px bg-border-light first:hidden" />}
            <div className="flex flex-col gap-0.5">
              {group.items.map(({ id, label, icon: Icon, adminOnly }) => {
                const active = activePage === id;
                return (
                  <button
                    key={id}
                    onClick={() => navigate(id)}
                    title={collapsed ? label : undefined}
                    className={`group relative flex items-center rounded-xl text-sm font-semibold transition-all duration-150
                      ${collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2.5'}
                      ${active
                        ? sideActiveCls
                        : 'text-text-muted hover:text-text-main hover:bg-bg-base'}`}
                  >
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-transform duration-150
                        ${active ? sideActiveIcon : 'text-text-muted group-hover:text-accent group-hover:scale-110'}`}
                      strokeWidth={active ? 2.4 : 2}
                    />
                    {!collapsed && <span className="flex-1 text-left truncate">{label}</span>}

                    {/* New-feed dot */}
                    {id === 'feed' && hasNewFeed && !active && (
                      <span className={`absolute h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-surface
                        ${collapsed ? 'top-1.5 right-2.5' : 'right-3 static ring-0'}`} />
                    )}
                    {/* Admin-only marker */}
                    {adminOnly && (
                      <span className={`h-2 w-2 shrink-0 rounded-full bg-red-500
                        ${collapsed ? 'absolute top-1.5 right-2.5 ring-2 ring-surface' : ''}`} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer: account card + logout */}
      <div className="shrink-0 border-t border-border-light p-2.5">
        {/* Basic / Advanced switch for medium screens, where the header has no
            room for it (on wide screens it sits in the header next to the theme). */}
        {onSetUiMode && (
          <button onClick={() => onSetUiMode(uiMode === 'basic' ? 'advanced' : 'basic')}
            title={uiMode === 'basic' ? 'Switch to Advanced (full app)' : 'Switch to Basic (simple view)'}
            className={`lg:hidden mb-2 w-full flex items-center rounded-xl border border-border-light bg-bg-base text-xs font-bold text-text-main hover:border-primary transition-colors
              ${collapsed ? 'justify-center p-2' : 'gap-2 px-3 py-2'}`}>
            <span>{uiMode === 'basic' ? '✨' : '⚙️'}</span>
            {!collapsed && <span className="flex-1 text-left">{uiMode === 'basic' ? 'Basic view' : 'Advanced view'}<span className="block text-[10px] font-semibold text-text-muted">Tap to switch</span></span>}
          </button>
        )}
        {/* Layout picker — each variant is a structurally different interface. */}
        {!collapsed && (
          <div className="mb-2">
            <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-text-muted">Layout</p>
            <div className="grid grid-cols-1 gap-1">
              {UI_VARIANTS.map((v) => {
                const on = uiVariant === v.id;
                return (
                  <button key={v.id} onClick={() => pickVariant(v.id)} title={v.tag} aria-pressed={on}
                    className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors ${on ? 'border-primary bg-primary/10' : 'border-border-light bg-bg-base hover:bg-border-light'}`}>
                    <span className={`block text-[11.5px] font-bold ${on ? 'text-primary' : 'text-text-main'}`}>{v.name}</span>
                    <span className="block text-[9.5px] leading-tight text-text-muted">{v.tag}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Theme picker — each theme restyles the whole app (colour, font, shape). */}
        <div className="mb-2">
          {!collapsed && <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-text-muted">Theme</p>}
          <div className={collapsed ? 'flex flex-col items-center gap-1.5' : 'flex items-center justify-between gap-1'}>
            {THEMES.map((t) => {
              const on = theme === t.id;
              return (
                <button key={t.id} onClick={() => pickTheme(t.id)} title={`${t.name} — ${t.tag}`} aria-pressed={on}
                  className={`grid place-items-center rounded-full transition-transform hover:scale-110 ${collapsed ? 'h-6 w-6' : 'h-7 w-7'} ${on ? 'ring-2 ring-primary ring-offset-1 ring-offset-surface' : 'ring-1 ring-black/10'}`}
                  style={{ background: t.swatch }}>
                  {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </button>
              );
            })}
          </div>
        </div>

        <button
          onClick={() => setActivePage('account')}
          title={collapsed ? (user?.name || 'My Account') : undefined}
          className={`w-full flex items-center rounded-xl border border-border-light bg-bg-base hover:border-primary transition-colors
            ${collapsed ? 'justify-center p-2' : 'gap-2.5 px-3 py-2'}`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
            {user?.name?.[0] || 'U'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-xs font-bold text-text-main leading-tight">{user?.name || 'User'}</p>
              <span className={`text-[10px] font-bold ${roleColor}`}>{user?.role || 'Devotee'}</span>
            </div>
          )}
        </button>

        <button
          onClick={onLogout}
          title={collapsed ? 'Sign Out' : undefined}
          className={`mt-2 w-full flex items-center rounded-xl border border-red-100 dark:border-red-900 bg-red-50 dark:bg-red-950 text-red-500 hover:bg-red-100 dark:hover:bg-red-900 transition-colors
            ${collapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2.5'}`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="text-sm font-bold">Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}
