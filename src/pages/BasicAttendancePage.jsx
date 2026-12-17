import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { dataService } from '../services/dataService';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { Card, PageHeader, fmtDay } from '../components/BasicUi';

// ─────────────────────────────────────────────────────────────────────────────
// Basic Attendance — a turnout chart for the last sabhas and one card per sabha
// (tap to see who came / who didn't). A Sevak also sees which of THEIR devotees
// attended each sabha. Same data as the Advanced page (getGroupAttendance).
// ─────────────────────────────────────────────────────────────────────────────

const key = (n) => String(n || '').toLowerCase().replace(/[^a-z]/g, '');
const pctOf = (s) => (s.total ? Math.round((s.present / s.total) * 100) : 0);
const barCls = (p) => (p >= 50 ? 'bg-emerald-500' : p >= 25 ? 'bg-amber-500' : 'bg-rose-400');

export default function BasicAttendancePage({ user }) {
  const [data, setData] = useState(() => dataService.getCachedGroupAttendance());
  const [loading, setLoading] = useState(() => !dataService.getCachedGroupAttendance());
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    let alive = true;
    dataService.getGroupAttendance().then((r) => { if (alive) { if (r) setData(r); setLoading(false); } });
    return () => { alive = false; };
  }, []);

  const scoped = isScopedUser(user);
  const myNames = useMemo(() => {
    if (!scoped) return null;
    return new Set(scopeDevotees(user, dataService.getDevotees()).map(d => key(d.name)));
  }, [user, scoped]);

  const sessions = data?.sessions || [];
  // One entry per date for the chart and totals: when a date has both our group's
  // session and an app-recorded "All members" one, the fuller app one wins.
  const perDay = useMemo(() => {
    const m = new Map();
    sessions.forEach(x => { const d = String(x.date || '').slice(0, 10); const cur = m.get(d); if (!cur || (x.source === 'app' && cur.source !== 'app')) m.set(d, x); });
    return [...m.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [sessions]);
  const recent = perDay.slice(0, 10).reverse(); // oldest → newest for the chart
  const maxPresent = Math.max(1, ...recent.map(s => s.present));
  const avg = perDay.length ? Math.round(perDay.reduce((a, s) => a + pctOf(s), 0) / perDay.length) : 0;
  const last = perDay[0];
  const trend = perDay.length > 1 ? perDay[0].present - perDay[1].present : 0;

  return (
    <div className="mx-auto w-full max-w-4xl px-3 pt-4 sm:px-6 sm:pt-6">
      <PageHeader emoji="✅" title="Attendance" sub="Sabha turnout at a glance" />

      {loading && !data && (
        <div className="mt-10 flex items-center justify-center gap-2 text-sm text-text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading attendance…</div>
      )}
      {!loading && !data && (
        <Card className="p-10 text-center text-sm text-text-muted">Couldn't load attendance right now. Please try again later.</Card>
      )}

      {data && (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2.5">
            {[
              ['🪔', 'Sabhas', perDay.length, null],
              ['📈', 'Avg turnout', `${avg}%`, null],
              ['🙋', 'Last sabha', last ? last.present : 0, last && trend ? `${trend > 0 ? '▲' : '▼'} ${Math.abs(trend)}` : null],
            ].map(([e, l, v, b]) => (
              <Card key={l} className="p-3.5">
                <p className="text-lg">{e}</p>
                <p className="mt-1 text-[11px] font-semibold text-text-muted">{l}</p>
                <p className="flex items-end gap-1.5 text-2xl font-black leading-none text-text-main">{v}
                  {b && <span className={`text-[11px] font-bold ${trend > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>{b}</span>}</p>
              </Card>
            ))}
          </div>

          {recent.length > 1 && (
            <Card className="mb-4 p-4 sm:p-5">
              <h2 className="mb-3 text-base font-black text-text-main">📊 Last {recent.length} sabhas</h2>
              <div className="flex h-40 items-end gap-1.5 sm:gap-3">
                {recent.map(s => {
                  const p = pctOf(s);
                  return (
                    <button key={s.id} onClick={() => setOpenId(s.id)} title={`${fmtDay(s.date)} — ${s.present}/${s.total}`}
                      className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-[10px] font-black text-text-main">{s.present}</span>
                      <span className={`w-full max-w-[36px] rounded-t-lg ${barCls(p)} opacity-85 group-hover:opacity-100`} style={{ height: `${Math.max(4, (s.present / maxPresent) * 100)}%` }} />
                      <span className="w-full truncate text-center text-[9px] font-semibold text-text-muted">{fmtDay(s.date).split(' ').slice(0, 2).join(' ')}</span>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          <div className="space-y-2.5">
            {sessions.map(s => {
              const p = pctOf(s);
              const open = openId === s.id;
              const mineCame = myNames ? s.names.filter(n => myNames.has(key(n))) : null;
              return (
                <Card key={s.id} className="overflow-hidden">
                  <button onClick={() => setOpenId(open ? null : s.id)} className="flex w-full items-center gap-3 p-4 text-left">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-orange-50 text-xl dark:bg-orange-950">🪔</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-black text-text-main">{s.title || fmtDay(s.date)}</p>
                      <p className="truncate text-[11px] text-text-muted">{fmtDay(s.date)}{s.venue ? ` · ${s.venue}` : ''}{s.source === 'app' ? ' · All members' : ' · Our group'}</p>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg-base"><div className={`h-full rounded-full ${barCls(p)}`} style={{ width: `${p}%` }} /></div>
                      {mineCame && mineCame.length > 0 && <p className="mt-1 truncate text-[11px] font-bold text-emerald-600">⭐ {mineCame.length} of yours came</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-lg font-black leading-none text-text-main">{s.present}<span className="text-xs font-semibold text-text-muted">/{s.total}</span></p>
                      <p className="text-[10px] font-bold text-text-muted">{p}%</p>
                    </div>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && (
                    <div className="border-t border-border-light px-4 py-3">
                      <p className="mb-1.5 text-[11px] font-black text-emerald-700 dark:text-emerald-300">✅ Came ({s.names.length})</p>
                      {s.names.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {s.names.map((n, i) => (
                            <span key={i} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${myNames?.has(key(n)) ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'}`}>{n}</span>
                          ))}
                        </div>
                      ) : <p className="text-xs text-text-muted">No one marked present.</p>}
                      {s.absent?.length > 0 && (<>
                        <p className="mb-1.5 mt-3 text-[11px] font-black text-rose-600 dark:text-rose-300">❌ Didn't come ({s.absent.length})</p>
                        <div className="flex flex-wrap gap-1.5">
                          {s.absent.map((n, i) => (
                            <span key={i} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${myNames?.has(key(n)) ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'}`}>{n}</span>
                          ))}
                        </div>
                      </>)}
                      {myNames && <p className="mt-3 text-[10px] text-text-muted">Dark chips are your own devotees — call the ones who didn't come. 📞</p>}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
          <div className="h-8" />
        </>
      )}
    </div>
  );
}
