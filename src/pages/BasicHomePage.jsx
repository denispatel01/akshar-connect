import React, { useEffect, useMemo, useState } from 'react';
import { PhoneCall, MessageCircle, ChevronRight, Users, CalendarCheck, CalendarDays, Sparkles } from 'lucide-react';
import { dataService } from '../services/dataService';
import { scopeDevotees, isScopedUser, karyakartaNameMatches } from '../utils/myDevotees';
import { upcomingBirthdays, birthdayLabel } from '../utils/birthdays';
import { hasAnyTag } from '../services/devoteeSchema';

// ─────────────────────────────────────────────────────────────────────────────
// Basic home — the simple, focused start screen for Basic mode. A karyakarta sees
// only what they need today: how many devotees they look after, the live
// follow-up drive (with a "Start calling" button), who to call, birthdays, and
// where their families live. Sevaks see only their own families (utils/myDevotees).
// ─────────────────────────────────────────────────────────────────────────────

const parseList = (v) => String(v || '').split('|').map(s => s.trim()).filter(Boolean);
const contacted = (f) => !!(f && (f.call || f.inPerson || f.message || f.outcome));
const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
const initials = (name) => String(name || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean)
  .filter((w, i, a) => i === 0 || i === a.length - 1).map(w => w[0]).join('').toUpperCase().slice(0, 2);
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';
const AVATAR = ['bg-orange-100 text-orange-700', 'bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-pink-100 text-pink-700'];
const avatarCls = (id) => AVATAR[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR.length];

function Card({ className = '', children }) {
  return <div className={`rounded-3xl border border-border-light bg-surface ${className}`}>{children}</div>;
}

function Kpi({ emoji, tint, label, value, badge, badgeCls, onClick }) {
  return (
    <button onClick={onClick} className="rounded-3xl border border-border-light bg-surface p-4 text-left transition-colors hover:border-primary active:scale-[0.99]">
      <span className={`grid h-10 w-10 place-items-center rounded-2xl text-lg ${tint}`}>{emoji}</span>
      <p className="mt-3 text-xs font-semibold text-text-muted">{label}</p>
      <div className="mt-0.5 flex items-end justify-between gap-2">
        <span className="text-[28px] font-black leading-none tracking-tight text-text-main">{value}</span>
        {badge && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badgeCls}`}>{badge}</span>}
      </div>
    </button>
  );
}

function ContactButtons({ d, waText }) {
  const mob = last10(d.mobile || d.whatsapp);
  if (!mob) return <span className="text-[11px] text-text-muted">No mobile</span>;
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <a href={`tel:${mob}`} title={`Call ${mob}`} aria-label={`Call ${d.name}`}
        className="grid h-9 w-9 place-items-center rounded-xl border border-border-light bg-surface text-sky-600 hover:border-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950">
        <PhoneCall className="h-4 w-4" />
      </a>
      <a href={`https://wa.me/91${mob}${waText ? `?text=${encodeURIComponent(waText)}` : ''}`} target="_blank" rel="noreferrer" title="WhatsApp" aria-label={`WhatsApp ${d.name}`}
        className="grid h-9 w-9 place-items-center rounded-xl border border-border-light bg-surface text-emerald-600 hover:border-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950">
        <MessageCircle className="h-4 w-4" />
      </a>
    </div>
  );
}

export default function BasicHomePage({ user, setActivePage, onSetUiMode }) {
  // Re-read the cached data whenever the background refresh lands.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick(t => t + 1);
    window.addEventListener('ac-data-refreshed', on);
    return () => window.removeEventListener('ac-data-refreshed', on);
  }, []);

  const mine = useMemo(() => {
    const seen = new Set();
    const all = dataService.getDevotees().filter(d => (seen.has(d.id) ? false : (seen.add(d.id), true)));
    return scopeDevotees(user, all);
  }, [user, tick]);
  const families = useMemo(() => new Set(mine.map(d => d.familyId || d.id)).size, [mine]);

  // The live drive: the latest event (by date) from the last ~45 days onward; else
  // the most recent event of all.
  const drive = useMemo(() => {
    const evs = [...(dataService.getEvents() || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const cutoff = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
    const ev = evs.find(e => String(e.date || '') >= cutoff) || evs[0];
    if (!ev) return null;
    const fups = dataService.getFollowupsForEvent(ev.id) || [];
    const fmap = {}; fups.forEach(f => { fmap[f.devoteeId] = f; });
    const tags = parseList(ev.tags);
    const people = mine.filter(d => fmap[d.id]?.manual || hasAnyTag(d, tags));
    // External (non-devotee) entries in this drive — a Sevak gets only their own.
    fups.filter(f => String(f.devoteeId).startsWith('EXT-'))
      .filter(f => !isScopedUser(user) || karyakartaNameMatches(user, f.extKaryakarta))
      .forEach(f => people.push({ id: f.devoteeId, name: f.extName || 'External entry', mobile: f.extMobile || '', external: true, type: 'Primary' }));
    const byOutcome = {};
    let done = 0;
    people.forEach(d => { const f = fmap[d.id]; if (contacted(f)) done++; if (f?.outcome) byOutcome[f.outcome] = (byOutcome[f.outcome] || 0) + 1; });
    const pending = people.filter(d => !contacted(fmap[d.id]))
      .sort((a, b) => (a.type === 'Primary' ? 0 : 1) - (b.type === 'Primary' ? 0 : 1) || String(a.name).localeCompare(String(b.name)));
    return { ev, total: people.length, done, pending, byOutcome, outcomes: parseList(ev.outcomes) };
  }, [mine, user, tick]);

  const birthdays = useMemo(() => upcomingBirthdays(mine, 7), [mine]);
  const todayBirthdays = birthdays.filter(b => b.info.isToday).length;
  const newCount = useMemo(() => {
    const cutoff = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    return mine.filter(d => String(d.dateOfJoining || '') >= cutoff).length;
  }, [mine]);
  const areas = useMemo(() => {
    const m = new Map();
    mine.forEach(d => { const k = String(d.area || '').trim() || 'No area'; m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [mine]);

  const pct = drive && drive.total ? Math.round((drive.done / drive.total) * 100) : 0;
  const openDevotee = (d) => { if (!d.external) setActivePage('devotees', { openDevoteeId: d.id }); };
  const startCalling = () => setActivePage('followups', drive ? { eventId: drive.ev.id } : undefined);
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pt-4 sm:px-6 sm:pt-6">
      {/* Greeting */}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-text-muted">{part} · Jay Swaminarayan 🙏</p>
          <h1 className="text-2xl font-black tracking-tight text-text-main sm:text-[28px]">{firstName(user?.name) || 'Welcome'}</h1>
          <p className="mt-0.5 text-sm text-text-muted">
            {drive && drive.pending.length
              ? <>You have <b className="text-text-main">{drive.pending.length}</b> {drive.pending.length === 1 ? 'call' : 'calls'} waiting for {drive.ev.title}.</>
              : 'Your seva at a glance.'}
          </p>
        </div>
        <span className="rounded-full border border-border-light bg-surface px-3 py-1 text-[11px] font-bold text-text-muted">
          ✨ Basic view{isScopedUser(user) ? ' · only your families' : ''}
        </span>
      </div>

      {!mine.length ? (
        <Card className="p-8 text-center">
          <p className="text-4xl">🙏</p>
          <h2 className="mt-3 text-lg font-black text-text-main">No devotees are assigned to you yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
            Devotees appear here when you're set as their follow-up karyakarta. Ask an admin to assign families to you, or open the full app.
          </p>
          {onSetUiMode && (
            <button onClick={() => onSetUiMode('advanced')} className="mt-4 rounded-2xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-hover">
              ⚙️ Open Advanced view
            </button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-w-0 flex-col gap-4">
            {/* KPI cards */}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <Kpi emoji="👥" tint="bg-orange-100 dark:bg-orange-950" label="My devotees" value={mine.length}
                badge={`${families} families`} badgeCls="bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300"
                onClick={() => setActivePage('devotees')} />
              <Kpi emoji="⏳" tint="bg-amber-100 dark:bg-amber-950" label="Calls waiting" value={drive ? drive.pending.length : 0}
                badge={drive ? `of ${drive.total}` : null} badgeCls="bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                onClick={startCalling} />
              <Kpi emoji="🎂" tint="bg-violet-100 dark:bg-violet-950" label="Birthdays this week" value={birthdays.length}
                badge={todayBirthdays ? `${todayBirthdays} today` : null} badgeCls="bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
                onClick={() => document.getElementById('basic-birthdays')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
              <Kpi emoji="🪔" tint="bg-emerald-100 dark:bg-emerald-950" label="New this month" value={newCount}
                badge={newCount ? '▲ joined' : null} badgeCls="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                onClick={() => setActivePage('devotees')} />
            </div>

            {/* Quick actions (phone-friendly) */}
            <div className="grid grid-cols-4 gap-2 lg:hidden">
              {[
                ['📞', 'Follow-up', () => startCalling()],
                ['👥', 'Devotees', () => setActivePage('devotees')],
                ['✅', 'Attendance', () => setActivePage('attendance')],
                ['📅', 'Calendar', () => setActivePage('calendar')],
              ].map(([e, l, fn]) => (
                <button key={l} onClick={fn} className="flex flex-col items-center gap-1.5">
                  <span className="grid h-14 w-full place-items-center rounded-2xl border border-border-light bg-surface text-2xl">{e}</span>
                  <span className="text-[11px] font-bold text-text-muted">{l}</span>
                </button>
              ))}
            </div>

            {/* Who to call */}
            <Card className="p-4 sm:p-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-black text-text-main">📋 Call today</h2>
                {drive && <button onClick={startCalling} className="flex items-center text-xs font-bold text-primary">Open drive <ChevronRight className="h-4 w-4" /></button>}
              </div>
              {!drive ? (
                <p className="py-6 text-center text-sm text-text-muted">No follow-up drive yet.</p>
              ) : !drive.pending.length ? (
                <p className="py-6 text-center text-sm font-semibold text-emerald-600">🎉 Everyone in {drive.ev.title} has been contacted.</p>
              ) : (
                <ul className="divide-y divide-border-light">
                  {drive.pending.slice(0, 8).map(d => (
                    <li key={d.id} className="flex items-center gap-3 py-2.5">
                      <button onClick={() => openDevotee(d)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-black ${avatarCls(d.id)}`}>{initials(d.name)}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-text-main">{d.name}</span>
                          <span className="block truncate text-[11px] text-text-muted">⏳ {drive.ev.title}{d.area ? ` · ${d.area}` : ''}{d.external ? ' · External' : ''}</span>
                        </span>
                      </button>
                      <ContactButtons d={d} waText={`🙏 Jay Swaminarayan ${firstName(d.name)}`} />
                    </li>
                  ))}
                </ul>
              )}
              {drive && drive.pending.length > 8 && (
                <button onClick={startCalling} className="mt-2 w-full rounded-2xl bg-bg-base py-2 text-xs font-bold text-text-muted hover:text-primary">
                  + {drive.pending.length - 8} more in the drive
                </button>
              )}
            </Card>

            {/* Families by area — a quick picture of where your devotees live */}
            <Card className="p-4 sm:p-5">
              <h2 className="mb-3 flex items-center justify-between text-base font-black text-text-main">
                <span>📍 My devotees by area</span><span className="text-xs font-semibold text-text-muted">Top {areas.length}</span>
              </h2>
              <div className="space-y-2.5">
                {areas.map(([name, n]) => (
                  <div key={name} className="flex items-center gap-3">
                    <span className="w-32 shrink-0 truncate text-xs font-semibold text-text-main sm:w-40">{name}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-bg-base">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, Math.round((n / (areas[0]?.[1] || 1)) * 100))}%` }} />
                    </div>
                    <span className="w-8 shrink-0 text-right text-xs font-black text-text-main">{n}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Right column */}
          <div className="flex min-w-0 flex-col gap-4">
            {drive && (
              <Card className="p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="min-w-0 truncate text-base font-black text-text-main">🚌 {drive.ev.title}</h2>
                  <span className="shrink-0 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700 dark:bg-orange-950 dark:text-orange-300">Live</span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="grid h-28 w-28 shrink-0 place-items-center rounded-full"
                    style={{ background: `conic-gradient(#10B981 0 ${pct}%, #F59E0B ${pct}% 100%)` }}
                    role="img" aria-label={`${pct}% contacted`}>
                    <div className="grid h-[86px] w-[86px] place-items-center rounded-full bg-surface text-center">
                      <div><p className="text-2xl font-black leading-none text-text-main">{pct}%</p><p className="text-[10px] font-semibold text-text-muted">done</p></div>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                    <p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Contacted <b className="ml-auto text-text-main">{drive.done}</b></p>
                    <p className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Waiting <b className="ml-auto text-text-main">{drive.pending.length}</b></p>
                    {Object.entries(drive.byOutcome).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([o, n]) => (
                      <p key={o} className="flex items-center gap-2 text-xs text-text-muted"><span className="h-2 w-2 rounded-full bg-sky-400" /> <span className="truncate">{o}</span> <b className="ml-auto text-text-main">{n}</b></p>
                    ))}
                  </div>
                </div>
                <button onClick={startCalling}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-black text-white hover:bg-primary-hover active:scale-[0.99]">
                  <PhoneCall className="h-4 w-4" /> {drive.pending.length ? `Start calling (${drive.pending.length})` : 'Open drive'}
                </button>
              </Card>
            )}

            <Card className="p-4 sm:p-5">
              <h2 id="basic-birthdays" className="mb-1 flex items-center justify-between text-base font-black text-text-main">
                <span>🎂 Birthdays</span><span className="text-xs font-semibold text-text-muted">Next 7 days</span>
              </h2>
              {!birthdays.length ? (
                <p className="py-5 text-center text-sm text-text-muted">No birthdays this week.</p>
              ) : (
                <ul className="divide-y divide-border-light">
                  {birthdays.slice(0, 6).map(({ devotee: d, info }) => (
                    <li key={d.id} className="flex items-center gap-3 py-2.5">
                      <button onClick={() => openDevotee(d)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-black ${avatarCls(d.id)}`}>{initials(d.name)}</span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-text-main">{d.name}</span>
                          <span className={`block text-[11px] ${info.isToday ? 'font-bold text-violet-600' : 'text-text-muted'}`}>{birthdayLabel(info)} · turns {info.turning}</span>
                        </span>
                      </button>
                      <ContactButtons d={d} waText={`🙏 Jay Swaminarayan ${firstName(d.name)}! Wishing you a very happy birthday 🎂`} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            {/* Shortcuts */}
            <Card className="p-2">
              {[
                [Users, 'My devotees', `${mine.length} people · ${families} families`, () => setActivePage('devotees')],
                [CalendarCheck, 'Attendance', 'Mark sabha attendance', () => setActivePage('attendance')],
                [CalendarDays, 'Calendar', 'Sabhas and seva', () => setActivePage('calendar')],
                ...(onSetUiMode ? [[Sparkles, 'Advanced view', 'Every module of the app', () => onSetUiMode('advanced')]] : []),
              ].map(([Icon, label, sub, fn]) => (
                <button key={label} onClick={fn} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-bg-base">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-bg-base text-text-muted"><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-text-main">{label}</span><span className="block truncate text-[11px] text-text-muted">{sub}</span></span>
                  <ChevronRight className="h-4 w-4 text-text-muted" />
                </button>
              ))}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
