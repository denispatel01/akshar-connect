import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, MapPin, PhoneCall, MessageCircle } from 'lucide-react';
import { dataService } from '../services/dataService';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { birthdayInfo, birthdayLabel } from '../utils/birthdays';
import { reachKeyOf } from '../context/ReachabilityFilter';
import { Card, Avatar, ContactButtons, Chips, SearchBox, ageOf, firstName } from '../components/BasicUi';

// The full profile (edit, tags, QR, timeline) is reused from the Advanced page.
const DevoteesPage = lazy(() => import('./DevoteesPage'));

// ─────────────────────────────────────────────────────────────────────────────
// Basic mode = this ONE screen. A sevak sees every devotee in the families they
// look after, a dashboard of how close each one is (reach tags 100/75/50/10%),
// and their yuva seva: give a personal touch to the 75/50/10% devotees, and get
// introduced (via Digeshbhai) to anyone they don't know yet.
// ─────────────────────────────────────────────────────────────────────────────

const PAGE = 60;
const norm = (s) => String(s || '').toLowerCase();

// Coordinator a sevak contacts to get introduced to devotees they don't know.
const COORDINATOR = { name: 'Digeshbhai', mobile: '9924598434' };

export const REACH = [
  { key: 'reach-active', pct: '100%', title: 'Active', sub: 'Regular in satsang', emoji: '💚',
    tile: 'from-emerald-500 to-emerald-600', bar: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  { key: 'reach-moderate', pct: '75%', title: 'More sadbhav', sub: 'Reachable, warm', emoji: '💛',
    tile: 'from-amber-400 to-amber-500', bar: 'bg-amber-400', chip: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  { key: 'reach-50', pct: '50%', title: 'Less sadbhav', sub: 'Hard to reach', emoji: '🧡',
    tile: 'from-orange-500 to-orange-600', bar: 'bg-orange-500', chip: 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300' },
  { key: 'reach-unknown', pct: '10%', title: 'Darshan only', sub: 'Prabodh Swamiji darshan in Surat', emoji: '🤍',
    tile: 'from-rose-500 to-rose-600', bar: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
];
const REACH_BY = Object.fromEntries(REACH.map(r => [r.key, r]));
const NEEDS_TOUCH = ['reach-moderate', 'reach-50', 'reach-unknown'];

function ReachBadge({ k }) {
  const r = REACH_BY[k];
  if (!r) return <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">Not rated</span>;
  return <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-black ${r.chip}`}>{r.pct}</span>;
}

function PersonRow({ d, onOpen, compact = false }) {
  const age = ageOf(d.dob);
  const bi = birthdayInfo(d.dob);
  const soon = bi && bi.daysUntil <= 7;
  const sub = [age != null ? `${age} yrs` : null, d.relation && d.relation !== 'Self' ? d.relation : null, !compact && d.area ? d.area : null].filter(Boolean).join(' · ');
  return (
    <div className="flex items-center gap-3 py-2.5">
      <button onClick={() => onOpen(d)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Avatar id={d.id} name={d.name} size={compact ? 'h-9 w-9 text-xs' : 'h-11 w-11 text-sm'} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-bold text-text-main">{d.name}</span>
            <ReachBadge k={reachKeyOf(d)} />
          </span>
          <span className="block truncate text-[11px] text-text-muted">
            {soon && <b className="text-violet-600">🎂 {birthdayLabel(bi)} · </b>}{sub || '—'}
          </span>
        </span>
      </button>
      <ContactButtons d={d} waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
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
  const counts = useMemo(() => {
    const c = { all: mine.length, none: 0, touch: 0 };
    REACH.forEach(r => { c[r.key] = 0; });
    mine.forEach(d => { const k = reachKeyOf(d); if (k in c) c[k]++; else c.none++; if (NEEDS_TOUCH.includes(k)) c.touch++; });
    c.families = new Set(mine.map(d => d.familyId || d.id)).size;
    return c;
  }, [mine]);

  const areas = useMemo(() => {
    const m = new Map();
    mine.forEach(d => { const k = String(d.area || '').trim(); if (k) m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [mine]);

  const filtered = useMemo(() => {
    const t = norm(q).trim();
    const digits = t.replace(/\D/g, '');
    return mine.filter(d => {
      const k = reachKeyOf(d);
      if (reach === 'touch' && !NEEDS_TOUCH.includes(k)) return false;
      if (reach === 'none' && REACH_BY[k]) return false;
      if (REACH_BY[reach] && k !== reach) return false;
      if (area && String(d.area || '').trim() !== area) return false;
      if (!t) return true;
      return norm(d.name).includes(t) || norm(d.area).includes(t) || norm(d.id).includes(t)
        || (digits.length >= 3 && (String(d.mobile || '').includes(digits) || String(d.whatsapp || '').includes(digits)));
    }).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }, [mine, q, reach, area]);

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
  const shown = view === 'families' ? families.slice(0, limit) : filtered.slice(0, limit);
  const totalShown = view === 'families' ? families.length : filtered.length;
  const pickReach = (k) => {
    setReach(prev => (prev === k ? 'all' : k));
    setTimeout(() => document.getElementById('basic-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const activePct = counts.all ? Math.round((counts['reach-active'] / counts.all) * 100) : 0;
  const coordWa = `🙏 Jay Swaminarayan ${COORDINATOR.name}! I am ${user?.name || ''}. There are some devotees in my list whom I don't know personally yet. Please help me get in touch with them so I can meet them. 🙏`;
  const isCoordinator = String(user?.mobile || '').replace(/\D/g, '').slice(-10) === COORDINATOR.mobile;

  return (
    <div className="mx-auto w-full max-w-5xl px-3 pt-4 sm:px-6 sm:pt-6">
      {/* ── Hero ───────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#FF9D52] via-[#F57C25] to-[#D9560B] p-5 text-white shadow-lg shadow-orange-500/20 sm:p-7">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 right-16 h-40 w-40 rounded-full bg-white/10" />
        <p className="relative text-xs font-semibold text-white/85">{part} · Jay Swaminarayan 🙏</p>
        <h1 className="relative text-2xl font-black tracking-tight sm:text-3xl">{firstName(user?.name) || 'Welcome'}, your devotees</h1>
        <div className="relative mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
          <div><p className="text-4xl font-black leading-none sm:text-5xl">{counts.all}</p><p className="mt-1 text-xs font-semibold text-white/85">devotees</p></div>
          <div><p className="text-4xl font-black leading-none sm:text-5xl">{counts.families}</p><p className="mt-1 text-xs font-semibold text-white/85">families</p></div>
          <div><p className="text-4xl font-black leading-none sm:text-5xl">{activePct}%</p><p className="mt-1 text-xs font-semibold text-white/85">fully active</p></div>
        </div>
        {/* Distribution bar */}
        {counts.all > 0 && (
          <div className="relative mt-5">
            <div className="flex h-3 overflow-hidden rounded-full bg-white/25">
              {REACH.map(r => counts[r.key] > 0 && (
                <div key={r.key} className={`${r.bar} h-full border-r border-white/40 last:border-0`} style={{ width: `${(counts[r.key] / counts.all) * 100}%` }} title={`${r.pct}: ${counts[r.key]}`} />
              ))}
              {counts.none > 0 && <div className="h-full bg-slate-300" style={{ width: `${(counts.none / counts.all) * 100}%` }} />}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-3 text-[10px] font-bold text-white/90">
              {REACH.map(r => <span key={r.key}>{r.emoji} {r.pct} · {counts[r.key]}</span>)}
              {counts.none > 0 && <span>⚪ Not rated · {counts.none}</span>}
            </div>
          </div>
        )}
      </div>

      {!mine.length ? (
        <Card className="mt-4 p-8 text-center">
          <p className="text-4xl">🙏</p>
          <h2 className="mt-3 text-lg font-black text-text-main">No devotees are assigned to you yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">Devotees appear here when you are set as their follow-up karyakarta. Please contact {COORDINATOR.name}.</p>
          {onSetUiMode && <button onClick={() => onSetUiMode('advanced')} className="mt-4 rounded-2xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover">⚙️ Open Advanced view</button>}
        </Card>
      ) : (<>
        {/* ── Reach tiles ──────────────────────────────────────────────── */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {REACH.map(r => {
            const n = counts[r.key];
            const share = counts.all ? Math.round((n / counts.all) * 100) : 0;
            const on = reach === r.key;
            return (
              <button key={r.key} onClick={() => pickReach(r.key)} aria-pressed={on}
                className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${r.tile} p-4 text-left text-white shadow-md transition-transform active:scale-[0.98] ${on ? 'ring-4 ring-offset-2 ring-offset-bg-base ring-text-main/70' : ''}`}>
                <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/15" />
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white/25 px-2 py-0.5 text-xs font-black">{r.pct}</span>
                  <span className="text-xl">{r.emoji}</span>
                </div>
                <p className="mt-3 text-4xl font-black leading-none">{n}</p>
                <p className="mt-1.5 text-sm font-black">{r.title}</p>
                <p className="line-clamp-2 text-[11px] font-semibold text-white/85">{r.sub}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-white" style={{ width: `${share}%` }} /></div>
                <p className="mt-1 text-[10px] font-bold text-white/85">{share}% of your devotees</p>
              </button>
            );
          })}
        </div>

        {/* ── Yuva seva message ────────────────────────────────────────── */}
        <Card className="mt-4 overflow-hidden">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-orange-50 text-3xl dark:bg-orange-950">🎯</div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-black uppercase tracking-wider text-primary">Your yuva seva</p>
              <h2 className="text-lg font-black leading-snug text-text-main">
                {counts.touch} {counts.touch === 1 ? 'devotee needs' : 'devotees need'} your personal touch 🙏
              </h2>
              <ul className="mt-2 space-y-1.5 text-sm text-text-main">
                <li>📞 Contact your <b>75%</b> ({counts['reach-moderate']}), <b>50%</b> ({counts['reach-50']}) and <b>10%</b> ({counts['reach-unknown']}) devotees more often. Call them, meet them, and give them a personal touch.</li>
                {!isCoordinator && <li>🤝 Don't know a devotee yet? Contact <b>{COORDINATOR.name}</b>, get introduced, and <b>meet them personally</b>.</li>}
                <li className="font-semibold text-primary">✨ Every devotee you bring closer is your yuva seva.</li>
              </ul>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-52">
              <button onClick={() => pickReach('touch')}
                className="w-full whitespace-nowrap rounded-2xl bg-primary px-4 py-3 text-sm font-black text-white hover:bg-primary-hover">
                🎯 Show the {counts.touch} →
              </button>
              {!isCoordinator && (
                <div className="flex gap-2">
                  <a href={`tel:${COORDINATOR.mobile}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border-light bg-surface px-3 py-3 text-xs font-bold text-sky-600 hover:border-sky-300">
                    <PhoneCall className="h-4 w-4" /> Call {COORDINATOR.name}
                  </a>
                  <a href={`https://wa.me/91${COORDINATOR.mobile}?text=${encodeURIComponent(coordWa)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${COORDINATOR.name}`}
                    className="grid w-12 place-items-center rounded-2xl border border-border-light bg-surface text-emerald-600 hover:border-emerald-300">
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
            <div className="flex shrink-0 rounded-2xl border border-border-light bg-surface p-1">
              {[['people', '👤'], ['families', '🏠']].map(([id, e]) => (
                <button key={id} onClick={() => setView(id)} aria-pressed={view === id} title={id === 'people' ? 'People' : 'Families'}
                  className={`rounded-xl px-3 text-base ${view === id ? 'bg-primary text-white' : ''}`}>{e}</button>
              ))}
            </div>
          </div>
          <Chips value={reach} onChange={setReach} items={[
            ['all', 'All', counts.all],
            ['touch', '🎯 Needs touch', counts.touch],
            ...REACH.map(r => [r.key, `${r.emoji} ${r.pct}`, counts[r.key]]),
            ...(counts.none ? [['none', '⚪ Not rated', counts.none]] : []),
          ]} />
          {areas.length > 1 && (
            <div className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0 [scrollbar-width:none]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-text-muted" />
              {[['', 'All areas'], ...areas.slice(0, 12).map(([a, n]) => [a, `${a} ${n}`])].map(([id, label]) => (
                <button key={id || 'all'} onClick={() => setArea(id)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${area === id ? 'bg-text-main text-bg-base' : 'text-text-muted hover:text-text-main'}`}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="mb-2 px-1 text-xs font-semibold text-text-muted">
          {REACH_BY[reach] ? `${REACH_BY[reach].emoji} ${REACH_BY[reach].pct} · ${REACH_BY[reach].title} — ${REACH_BY[reach].sub}` : reach === 'touch' ? '🎯 75%, 50% and 10% devotees — call and meet them' : reach === 'none' ? 'Not rated yet' : 'Everyone'}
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
                    className="flex w-full items-center gap-3 py-3 text-left">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-orange-50 text-xl dark:bg-orange-950">🏠</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-black text-text-main">{f.head?.name}</span>
                      <span className="block truncate text-[11px] text-text-muted">{f.members.length} {f.members.length === 1 ? 'member' : 'members'}{f.head?.area ? ` · ${f.head.area}` : ''}</span>
                    </span>
                    <span className="flex gap-1">{[...new Set(f.members.map(m => reachKeyOf(m)))].slice(0, 3).map(k => <ReachBadge key={k || 'none'} k={k} />)}</span>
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
            className="mt-3 flex w-full items-center justify-center gap-1 rounded-2xl border border-border-light bg-surface py-3 text-sm font-bold text-text-main hover:border-primary">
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
