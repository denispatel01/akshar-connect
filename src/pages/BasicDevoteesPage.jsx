import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { shortName } from '../utils/names';
import { ChevronDown, ChevronRight, MapPin, PhoneCall, MessageCircle, Search } from 'lucide-react';
import { dataService } from '../services/dataService';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { birthdayInfo, birthdayLabel } from '../utils/birthdays';
import { reachKeyOf } from '../context/ReachabilityFilter';
import { Card, Avatar, ContactButtons, Chips, SearchBox, ageOf, firstName } from '../components/BasicUi';
import { REACH_BY, SADBHAV_KEYS, ReachBadge, PriorityBadge, PriorityCard, ReachHero, ReachTiles, reachCounts, isPriority, passesGroup, passesKey, familyReachMap, isSwayamSevak, SwayamSevakBadge, SwayamSevakCard } from '../components/ReachDashboard';

// The full profile (edit, tags, QR, timeline) is reused from the Advanced page.
const DevoteesPage = lazy(() => import('./DevoteesPage'));

// ─────────────────────────────────────────────────────────────────────────────
// Basic mode = this ONE screen. A sevak sees every devotee in the families they
// look after, a dashboard of how close each one is (Regular / Sadbhav 75+50 /
// darshan only — totals count Regular + Sadbhav),
// priority devotees (introduced by Rakeshbhai / Ashishbhai) to contact first,
// and their yuva seva: give a personal touch to Warm (75%) / Distant (50%)
// devotees, and get
// introduced (via Digeshbhai) to anyone they don't know yet.
// ─────────────────────────────────────────────────────────────────────────────

const PAGE = 60;
const norm = (s) => String(s || '').toLowerCase();

// Coordinator a sevak contacts to get introduced to devotees they don't know.
const COORDINATOR = { name: 'Digeshbhai', mobile: '9924598434' };

function PersonRow({ d, onOpen, compact = false }) {
  const age = ageOf(d.dob);
  const bi = birthdayInfo(d.dob);
  const soon = bi && bi.daysUntil <= 7;
  const sub = [age != null ? `${age} yrs` : null, d.relation && d.relation !== 'Self' ? d.relation : null, !compact && d.area ? d.area : null].filter(Boolean).join(' · ');
  // Full name always visible (wraps to a 2nd line if long); badges + details below it.
  return (
    <div className="flex items-center gap-2.5 py-1.5">
      <button onClick={() => onOpen(d)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <Avatar id={d.id} name={d.name} size="h-8 w-8 text-[11px]" />
        <span className="min-w-0 flex-1">
          <span className="block break-words text-sm font-semibold leading-snug text-text-main">{shortName(d)}</span>
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-tight text-text-muted">
            {isPriority(d) && <PriorityBadge />}
            {isSwayamSevak(d) && <SwayamSevakBadge />}
            <ReachBadge k={reachKeyOf(d)} />
            {soon && <b className="text-violet-600">🎂 {birthdayLabel(bi)}</b>}
            {sub && <span>{sub}</span>}
          </span>
        </span>
      </button>
      <ContactButtons d={d} small waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
    </div>
  );
}

export default function BasicDevoteesPage({ user, openDevoteeId, onClearOpenDevotee, onSetUiMode }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick(t => t + 1);
    window.addEventListener('ac-data-refreshed', on);
    return () => window.removeEventListener('ac-data-refreshed', on);
  }, []);

  const mine = useMemo(() => {
    const seen = new Set();
    const all = dataService.getDevotees().filter(d => (seen.has(d.id) ? false : (seen.add(d.id), true)));
    return scopeDevotees(user, all).filter(d => !d.status || d.status === 'Active');
  }, [user, tick]);

  const [q, setQ] = useState('');
  const [reach, setReach] = useState('all');
  const [view, setView] = useState('people');
  const [area, setArea] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [openFam, setOpenFam] = useState(() => new Set());
  const [profileId, setProfileId] = useState(openDevoteeId || null);
  useEffect(() => { if (openDevoteeId) { setProfileId(openDevoteeId); onClearOpenDevotee?.(); } }, [openDevoteeId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setLimit(PAGE); }, [q, reach, view, area]);

  // Reach counts — the heart of the dashboard.
  // total / families / ambrish count Regular + Sadbhav only (not darshan-only).
  const counts = useMemo(() => reachCounts(mine), [mine]);
  // Each family's group (its highest reach) — used by the 🏠 Families view so a
  // family appears under exactly one card, matching the card counts.
  const famKey = useMemo(() => familyReachMap(mine), [mine]);

  // Everyone matching the reach chip + search (every filter except area).
  const beforeArea = useMemo(() => {
    const t = norm(q).trim();
    const digits = t.replace(/\D/g, '');
    return mine.filter(d => {
      // "All" = Regular + Sadbhav; but a search under "All" looks through everyone,
      // so a darshan-only devotee can still be found by name.
      const sel = reach === 'all' && t ? 'everyone' : reach;
      if (view === 'families' ? !passesKey(famKey.get(d.familyId || d.id) ?? '', sel) : !passesGroup(d, sel)) return false;
      if (!t) return true;
      return norm(d.name).includes(t) || norm(d.area).includes(t) || norm(d.id).includes(t)
        || (digits.length >= 3 && (String(d.mobile || '').includes(digits) || String(d.whatsapp || '').includes(digits)));
    });
  }, [mine, q, reach, view, famKey]);

  // Area pills follow the other filters: only areas (and counts) of the people
  // currently matching — e.g. pick "Distant" and you see the Distant devotees' areas.
  // Counts follow the 👤/🏠 toggle: people in People view, families in Families view.
  const areas = useMemo(() => {
    const m = new Map();
    beforeArea.forEach(d => {
      const k = String(d.area || '').trim(); if (!k) return;
      if (!m.has(k)) m.set(k, new Set());
      m.get(k).add(view === 'families' ? (d.familyId || d.id) : d.id);
    });
    return [...m.entries()].map(([a, set]) => [a, set.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [beforeArea, view]);
  const allAreasCount = useMemo(() => (view === 'families' ? new Set(beforeArea.map(d => d.familyId || d.id)).size : beforeArea.length), [beforeArea, view]);
  // A picked area that no longer has anyone in it resets to "All areas".
  useEffect(() => { if (area && !areas.some(([a]) => a === area)) setArea(''); }, [areas, area]);

  const filtered = useMemo(() => beforeArea
    .filter(d => !area || String(d.area || '').trim() === area)
    .sort((a, b) => String(a.name).localeCompare(String(b.name))), [beforeArea, area]);

  const families = useMemo(() => {
    if (view !== 'families') return [];
    const allById = {};
    mine.forEach(d => { const k = d.familyId || d.id; (allById[k] = allById[k] || []).push(d); });
    const keys = [...new Set(filtered.map(d => d.familyId || d.id))];
    return keys.map(k => {
      const members = (allById[k] || []).sort((a, b) => (a.type === 'Primary' ? 0 : 1) - (b.type === 'Primary' ? 0 : 1));
      return { id: k, head: members[0], members };
    }).sort((a, b) => String(a.head?.name).localeCompare(String(b.head?.name)));
  }, [view, filtered, mine]);

  const open = (d) => setProfileId(d.id);
  const priorityList = useMemo(() => mine.filter(isPriority).sort((a, b) => String(a.name).localeCompare(String(b.name))), [mine]);
  const shown = view === 'families' ? families.slice(0, limit) : filtered.slice(0, limit);
  const totalShown = view === 'families' ? families.length : filtered.length;
  const pickReach = (k) => {
    setReach(prev => (prev === k ? 'all' : k));
    setTimeout(() => document.getElementById('basic-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  // Dashboard cards count FAMILIES → open that group in the 🏠 Families view.
  const pickReachFamilies = (k) => {
    setReach(k); setView('families'); setArea('');
    setTimeout(() => document.getElementById('basic-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const coordWa = `🙏 Jay Swaminarayan ${COORDINATOR.name}! I am ${user?.name || ''}. There are some devotees in my list whom I don't know personally yet. Please help me get in touch with them so I can meet them. 🙏`;
  const isCoordinator = String(user?.mobile || '').replace(/\D/g, '').slice(-10) === COORDINATOR.mobile;

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pt-3 sm:px-6 sm:pt-5">
      {/* Global search — find any devotee (name, mobile, area, family), event or vato directly */}
      <button onClick={() => window.dispatchEvent(new Event('ac-open-search'))}
        className="mb-3 flex w-full items-center gap-3 rounded-xl border border-border-light bg-surface px-4 py-3 text-left shadow-xs transition-colors hover:border-primary/40">
        <Search className="h-5 w-5 shrink-0 text-text-muted" />
        <span className="truncate text-sm text-text-muted">Search devotees, mobile, area, events…</span>
      </button>
      <ReachHero title={`${firstName(user?.name) || 'Welcome'}, your devotees`} counts={counts}
        stats={[[counts.total, 'devotees'], [counts.families, 'families'], [counts.ambrish, 'ambrish']]} />

      {!mine.length ? (
        <Card className="mt-4 p-8 text-center">
          <p className="text-4xl">🙏</p>
          <h2 className="mt-3 text-[14px] font-semibold text-text-main">No devotees are assigned to you yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">Devotees appear here when you are set as their follow-up karyakarta. Please contact {COORDINATOR.name}.</p>
          {onSetUiMode && <button onClick={() => onSetUiMode('advanced')} className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover">⚙️ Open Advanced view</button>}
        </Card>
      ) : (<>
        <ReachTiles className="mt-4" counts={counts} active={view === 'families' ? reach : null} onPick={pickReachFamilies} />

        {/* ── Priority follow-up (Rakeshbhai / Ashishbhai references) ───── */}
        <PriorityCard className="mt-4" list={priorityList} onOpen={open} />

        {/* ── Swayam Sevaks: devotees who can help this karyakarta in seva ── */}
        <SwayamSevakCard className="mt-4" list={mine.filter(isSwayamSevak).sort((a, b) => String(a.name).localeCompare(String(b.name)))} onOpen={open} />

        {/* ── Yuva seva message ────────────────────────────────────────── */}
        <Card className="mt-4 overflow-hidden">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-orange-50 text-lg dark:bg-orange-950">🎯</div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Your yuva seva</p>
              <h2 className="text-[14px] font-semibold leading-snug text-text-main">
                {counts.fam?.sadbhav || 0} Sadbhav {counts.fam?.sadbhav === 1 ? 'family needs' : 'families need'} your personal touch 🙏
              </h2>
              <ul className="mt-2 space-y-1.5 text-sm text-text-main">
                <li>📞 Contact your <b>Sadbhav</b> families ({counts.fam?.['reach-moderate'] || 0} at 75%, {counts.fam?.['reach-50'] || 0} at 50%) more often. Call them, meet them, and give them a personal touch.</li>
                {!isCoordinator && <li>🤝 Don't know a devotee yet? Contact <b>{COORDINATOR.name}</b>, get introduced, and <b>meet them personally</b>.</li>}
                <li className="font-semibold text-primary">✨ Every devotee you bring closer is your yuva seva.</li>
              </ul>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-52">
              <button onClick={() => pickReachFamilies('sadbhav')}
                className="w-full whitespace-nowrap rounded-xl bg-primary px-4 py-3 text-sm font-black text-white hover:bg-primary-hover">
                🎯 Show them →
              </button>
              {!isCoordinator && (
                <div className="flex gap-2">
                  <a href={`tel:${COORDINATOR.mobile}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-light bg-surface px-3 py-3 text-xs font-bold text-sky-600 hover:border-sky-300">
                    <PhoneCall className="h-4 w-4" /> Call {COORDINATOR.name}
                  </a>
                  <a href={`https://wa.me/91${COORDINATOR.mobile}?text=${encodeURIComponent(coordWa)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${COORDINATOR.name}`}
                    className="grid w-12 place-items-center rounded-xl border border-border-light bg-surface text-emerald-600 hover:border-emerald-300">
                    <MessageCircle className="h-4 w-4" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* ── List ─────────────────────────────────────────────────────── */}
        <div id="basic-list" className="scroll-mt-2" />
        <div className="sticky top-0 z-10 -mx-3 mt-5 space-y-2.5 bg-bg-base/95 px-3 pb-3 pt-2 backdrop-blur sm:mx-0 sm:px-0">
          <div className="flex gap-2">
            <div className="min-w-0 flex-1"><SearchBox value={q} onChange={setQ} placeholder="Search name, mobile or area" /></div>
            <div className="flex shrink-0 rounded-xl border border-border-light bg-surface p-1">
              {[['people', '👤'], ['families', '🏠']].map(([id, e]) => (
                <button key={id} onClick={() => setView(id)} aria-pressed={view === id} title={id === 'people' ? 'People' : 'Families'}
                  className={`rounded-xl px-3 text-base ${view === id ? 'bg-primary text-white' : ''}`}>{e}</button>
              ))}
            </div>
          </div>
          <Chips value={reach === 'sadbhav' || SADBHAV_KEYS.includes(reach) ? 'sadbhav' : reach} onChange={setReach} items={[
            ['all', 'All', counts.total],
            ['reach-active', '💚 Regular', counts['reach-active']],
            ['sadbhav', '🧡 Sadbhav', counts.sadbhav],
            ...(reach === 'reach-unknown' ? [['reach-unknown', '🤍 Darshan only', counts['reach-unknown']]] : []),
            ...(reach === 'none' ? [['none', '⚪ Not rated', counts.none]] : []),
          ]} />
          {/* Sadbhav picked → split into 75% / 50% */}
          {(reach === 'sadbhav' || SADBHAV_KEYS.includes(reach)) && (
            <div className="flex items-center gap-1.5 pl-1">
              <span className="text-[11px] font-bold text-text-muted">Sadbhav:</span>
              {[['sadbhav', 'Both', counts.sadbhav], ['reach-moderate', '💛 75% · more', counts['reach-moderate']], ['reach-50', '🧡 50% · less', counts['reach-50']]].map(([id, label, n]) => (
                <button key={id} onClick={() => setReach(id)} aria-pressed={reach === id}
                  className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${reach === id ? 'border-primary bg-orange-50 text-primary dark:bg-orange-950' : 'border-border-light bg-surface text-text-muted'}`}>
                  {label} <span className="opacity-70">{n}</span>
                </button>
              ))}
            </div>
          )}
          {areas.length > 0 && (
            <div className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0 [scrollbar-width:none]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-text-muted" />
              {[['', `All areas ${allAreasCount}`], ...areas.map(([a, n]) => [a, `${a} ${n}`])].map(([id, label]) => (
                <button key={id || 'all'} onClick={() => setArea(id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${area === id ? 'bg-text-main text-bg-base' : 'text-text-muted hover:text-text-main'}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="mb-2 px-1 text-xs font-semibold text-text-muted">
          {REACH_BY[reach] ? `${REACH_BY[reach].emoji} ${REACH_BY[reach].name} — ${REACH_BY[reach].sub}` : reach === 'sadbhav' ? '🧡 Sadbhav (75% + 50%) — call and meet them' : reach === 'none' ? 'Not rated yet' : q.trim() ? 'Search results' : 'Regular + Sadbhav'}
          {' · '}{totalShown} {view === 'families' ? 'families' : 'people'}
        </p>

        {!totalShown ? (
          <Card className="p-10 text-center"><p className="text-3xl">🔍</p><p className="mt-2 text-sm font-semibold text-text-muted">No one matches.</p></Card>
        ) : view === 'families' ? (
          <div className="space-y-2.5">
            {shown.map(f => {
              const isOpen = openFam.has(f.id);
              return (
                <Card key={f.id} className="px-4">
                  <button onClick={() => setOpenFam(prev => { const n = new Set(prev); n.has(f.id) ? n.delete(f.id) : n.add(f.id); return n; })}
                    className="flex w-full items-center gap-2.5 py-2 text-left">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-orange-50 text-base dark:bg-orange-950">🏠</span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-semibold leading-snug text-text-main">{shortName(f.head)}</span>
                      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-tight text-text-muted">
                        {[...new Set(f.members.map(m => reachKeyOf(m)))].slice(0, 3).map(k => <ReachBadge key={k || 'none'} k={k} />)}
                        <span>{f.members.length} {f.members.length === 1 ? 'member' : 'members'}{f.head?.area ? ` · ${f.head.area}` : ''}</span>
                      </span>
                    </span>
                    
                    <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && <div className="divide-y divide-border-light border-t border-border-light">{f.members.map(m => <PersonRow key={m.id} d={m} onOpen={open} compact />)}</div>}
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="divide-y divide-border-light px-4">{shown.map(d => <PersonRow key={d.id} d={d} onOpen={open} />)}</Card>
        )}

        {totalShown > limit && (
          <button onClick={() => setLimit(l => l + PAGE)}
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl border border-border-light bg-surface py-3 text-sm font-bold text-text-main hover:border-primary">
            Show more <span className="text-text-muted">({totalShown - limit} left)</span> <ChevronRight className="h-4 w-4" />
          </button>
        )}
        <p className="py-6 text-center text-[11px] text-text-muted">
          Tap a name for the full profile.{isScopedUser(user) ? ' Showing only the families you look after.' : ''} Other modules are in ⚙️ Advanced.
        </p>
      </>)}

      {profileId && (
        <Suspense fallback={null}>
          <DevoteesPage key={profileId} user={user} openDevoteeId={profileId} onClearOpenDevotee={() => {}} onProfileClosed={() => setProfileId(null)} profileOnly />
        </Suspense>
      )}
    </div>
  );
}
