import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, MapPin } from 'lucide-react';
import { dataService } from '../services/dataService';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { birthdayInfo, birthdayLabel } from '../utils/birthdays';
import { Card, Avatar, ContactButtons, Chips, SearchBox, PageHeader, ageOf, firstName, last10 } from '../components/BasicUi';

// The full profile (edit, tags, QR, timeline) is reused from the Advanced page.
const DevoteesPage = lazy(() => import('./DevoteesPage'));

// ─────────────────────────────────────────────────────────────────────────────
// Basic "My Devotees" — one search box, a row of chips, and clean cards. No
// filter panels. People or Families view; tap anyone to open the full profile.
// Sevaks see only the families they look after (utils/myDevotees).
// ─────────────────────────────────────────────────────────────────────────────

const PAGE = 60;
const norm = (s) => String(s || '').toLowerCase();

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
            {d.type === 'Primary' && !compact && <span className="shrink-0 rounded-full bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 dark:bg-orange-950 dark:text-orange-300">Head</span>}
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

export default function BasicDevoteesPage({ user, openDevoteeId, onClearOpenDevotee }) {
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
  const [view, setView] = useState('people');
  const [area, setArea] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [openFam, setOpenFam] = useState(() => new Set());
  const [profileId, setProfileId] = useState(openDevoteeId || null);
  useEffect(() => { if (openDevoteeId) { setProfileId(openDevoteeId); onClearOpenDevotee?.(); } }, [openDevoteeId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setLimit(PAGE); }, [q, view, area]);

  const areas = useMemo(() => {
    const m = new Map();
    mine.forEach(d => { const k = String(d.area || '').trim(); if (k) m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [mine]);

  const counts = useMemo(() => ({
    families: new Set(mine.map(d => d.familyId || d.id)).size,
    birthdays: mine.filter(d => { const b = birthdayInfo(d.dob); return b && b.daysUntil <= 30; }).length,
    noMobile: mine.filter(d => !last10(d.mobile || d.whatsapp)).length,
    new: mine.filter(d => String(d.dateOfJoining || '') >= new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)).length,
  }), [mine]);

  const filtered = useMemo(() => {
    const t = norm(q).trim();
    const digits = t.replace(/\D/g, '');
    let list = mine.filter(d => {
      if (area && String(d.area || '').trim() !== area) return false;
      if (!t) return true;
      return norm(d.name).includes(t) || norm(d.area).includes(t) || norm(d.id).includes(t)
        || (digits.length >= 3 && (String(d.mobile || '').includes(digits) || String(d.whatsapp || '').includes(digits)));
    });
    if (view === 'birthdays') {
      return list.map(d => ({ d, b: birthdayInfo(d.dob) })).filter(x => x.b && x.b.daysUntil <= 30)
        .sort((a, b) => a.b.daysUntil - b.b.daysUntil).map(x => x.d);
    }
    if (view === 'new') list = list.filter(d => String(d.dateOfJoining || '') >= new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10))
      .sort((a, b) => String(b.dateOfJoining).localeCompare(String(a.dateOfJoining)));
    else if (view === 'nomobile') list = list.filter(d => !last10(d.mobile || d.whatsapp));
    else list = [...list].sort((a, b) => String(a.name).localeCompare(String(b.name)));
    return list;
  }, [mine, q, view, area]);

  // Families view: group the filtered people by family, head first.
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

  return (
    <div className="mx-auto w-full max-w-4xl px-3 pt-4 sm:px-6 sm:pt-6">
      <PageHeader emoji="👥" title="My Devotees"
        sub={<>{mine.length} people · {counts.families} families{isScopedUser(user) ? ' · only the families you look after' : ''}</>} />

      <div className="sticky top-0 z-10 -mx-3 space-y-2.5 bg-bg-base/95 px-3 pb-3 pt-1 backdrop-blur sm:mx-0 sm:px-0">
        <SearchBox value={q} onChange={setQ} placeholder="Search name, mobile or area" />
        <Chips value={view} onChange={setView} items={[
          ['people', '👤 People', mine.length],
          ['families', '🏠 Families', counts.families],
          ['birthdays', '🎂 Birthdays', counts.birthdays],
          ['new', '🆕 New', counts.new],
          ['nomobile', '📵 No mobile', counts.noMobile],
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
        {view === 'birthdays' ? 'Birthdays in the next 30 days' : view === 'new' ? 'Joined in the last 3 months' : view === 'nomobile' ? 'No mobile number saved — please collect it' : ''}
        {view !== 'people' && view !== 'families' ? ' · ' : ''}{totalShown} {view === 'families' ? 'families' : 'people'}
      </p>

      {!totalShown ? (
        <Card className="p-10 text-center">
          <p className="text-3xl">🔍</p>
          <p className="mt-2 text-sm font-semibold text-text-muted">{mine.length ? 'No one matches.' : 'No devotees are assigned to you yet.'}</p>
        </Card>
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
                  <span className="flex -space-x-2">
                    {f.members.slice(0, 3).map(m => <Avatar key={m.id} id={m.id} name={m.name} size="h-8 w-8 text-[9px] ring-2 ring-surface" />)}
                  </span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="divide-y divide-border-light border-t border-border-light">
                    {f.members.map(m => <PersonRow key={m.id} d={m} onOpen={open} compact />)}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="divide-y divide-border-light px-4">
          {shown.map(d => <PersonRow key={d.id} d={d} onOpen={open} />)}
        </Card>
      )}

      {totalShown > limit && (
        <button onClick={() => setLimit(l => l + PAGE)}
          className="mt-3 flex w-full items-center justify-center gap-1 rounded-2xl border border-border-light bg-surface py-3 text-sm font-bold text-text-main hover:border-primary">
          Show more <span className="text-text-muted">({totalShown - limit} left)</span> <ChevronRight className="h-4 w-4" />
        </button>
      )}
      {/* Full profile from the Advanced page (full-screen); closing it comes back here. */}
      {profileId && (
        <Suspense fallback={null}>
          <DevoteesPage key={profileId} user={user} openDevoteeId={profileId} onClearOpenDevotee={() => {}} onProfileClosed={() => setProfileId(null)} profileOnly />
        </Suspense>
      )}
      <p className="py-6 text-center text-[11px] text-text-muted">Tap a name to see the full profile. Add, export and bulk tools are in ⚙️ Advanced.</p>
    </div>
  );
}
