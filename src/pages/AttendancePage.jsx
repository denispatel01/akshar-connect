import React, { useEffect, useMemo, useState } from 'react';
import { shortName } from '../utils/names';
import PageTitle from '../components/PageTitle';
import { CalendarCheck, Users, ChevronDown, Trophy, ShieldAlert, Loader2, CalendarDays, MapPin, Percent, UserCheck, UserX, CheckCircle2, XCircle, User, Info, CloudOff, BarChart3 } from 'lucide-react';
import { StatBox, StatusDot, IconTile } from '../components/Kit';
import { dataService } from '../services/dataService';

const fmtDate = (s) => { try { return new Date(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); } catch { return s; } };

export default function AttendancePage({ user }) {
  const isStaff = user?.role === 'Admin' || user?.role === 'Sevak';
  // Show the last-seen attendance instantly from cache, then refresh in the
  // background — no full-screen spinner on every open.
  const [data, setData] = useState(() => dataService.getCachedGroupAttendance());
  const [loading, setLoading] = useState(() => !dataService.getCachedGroupAttendance());
  const [tab, setTab] = useState('sessions');
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    let alive = true;
    dataService.getGroupAttendance().then((r) => { if (alive) { if (r) setData(r); setLoading(false); } });
    return () => { alive = false; };
  }, []);

  const avg = useMemo(() => {
    if (!data?.sessions?.length) return 0;
    const tot = data.sessions.reduce((s, x) => s + (x.total ? x.present / x.total : 0), 0);
    return Math.round((tot / data.sessions.length) * 100);
  }, [data]);

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <IconTile icon={ShieldAlert} tone="red" size="lg" className="mx-auto" />
        <h2 className="mt-3 text-[15px] font-semibold text-text-main">Staff only</h2>
        <p className="mt-1 text-[12.5px] text-text-muted">Attendance is available to Admins and Sevaks.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-6">
      <PageTitle emoji={<CalendarCheck className="h-[18px] w-[18px] text-[#C2620F] dark:text-orange-300" />} title="Attendance" sub={<span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /> Sabha attendance — our group</span>} />

      {loading && (
        <div className="mt-10 flex items-center justify-center gap-2 text-[12.5px] text-text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading attendance…</div>
      )}

      {!loading && !data && (
        <div className="mt-6 rounded-xl border border-dashed border-border-light bg-surface p-10 text-center text-[12.5px] text-text-muted">
          <CloudOff className="mx-auto mb-2 h-6 w-6" />
          Couldn't load attendance right now. Pull to refresh or try again later.
        </div>
      )}

      {!loading && data && (
        <>
          {/* Summary */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <StatBox icon={Users} tone="blue" label="Our devotees" value={data.devoteeCount} />
            <StatBox icon={CalendarCheck} tone="orange" label="Sabhas" value={data.sessionCount} />
            <StatBox icon={Percent} tone="green" label="Avg turnout" value={`${avg}%`} />
          </div>

          {/* Tabs */}
          <div className="mt-4 flex gap-1 rounded-xl border border-border-light bg-bg-base p-1">
            {[{ id: 'sessions', label: 'By Sabha', icon: CalendarCheck }, { id: 'devotees', label: 'By Devotee', icon: Users }].map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setTab(id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${tab === id ? 'bg-surface text-primary shadow-sm' : 'text-text-muted hover:text-text-main'}`}>
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>

          {tab === 'sessions' && (
            <div className="mt-3 space-y-3">
              {data.sessions.reduce((groups, s) => {
                // Presentational grouping only: consecutive sessions on the same date share a heading.
                const key = String(s.date || '').slice(0, 10);
                const last = groups[groups.length - 1];
                if (last && last.key === key) last.items.push(s); else groups.push({ key, date: s.date, items: [s] });
                return groups;
              }, []).map((g) => (
              <div key={g.key || g.items[0].id}>
                <h4 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-text-main"><CalendarDays className="h-3.5 w-3.5 text-text-muted" />{fmtDate(g.date)}</h4>
                <div className="grid grid-cols-1 gap-y-2 lg:grid-cols-2 lg:gap-x-4">
              {g.items.map((s) => {
                const pct = s.total ? Math.round((s.present / s.total) * 100) : 0;
                const open = openId === s.id;
                return (
                  <div key={s.id} className="overflow-hidden rounded-xl border border-border-light bg-surface">
                    <button onClick={() => setOpenId(open ? null : s.id)} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left">
                      <IconTile icon={CalendarCheck} tone={pct >= 50 ? 'green' : pct >= 25 ? 'amber' : 'red'} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-semibold text-text-main">{s.title || fmtDate(s.date)}</p>
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-muted">
                          {s.venue && <span className="inline-flex min-w-0 items-center gap-0.5"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{s.venue}</span></span>}
                          <StatusDot tone={pct >= 50 ? 'green' : pct >= 25 ? 'amber' : 'red'}>{pct}%</StatusDot>
                          {s.source === 'app' && <span className="inline-flex items-center gap-0.5 rounded-md bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:bg-orange-950 dark:text-orange-300"><Users className="h-2.5 w-2.5" />All members</span>}</p>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-bg-base">
                          <div className={`h-full rounded-full ${pct >= 50 ? 'bg-emerald-500' : pct >= 25 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="inline-flex items-center gap-1 text-[13px] font-semibold text-text-main"><UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />{s.present}<span className="text-[11px] font-medium text-text-muted">/{s.total}</span></p>
                        <ChevronDown className={`ml-auto h-3.5 w-3.5 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
                      </div>
                    </button>
                    {open && (
                      <div className="border-t border-border-light px-3 py-2.5">
                        {s.source === 'app' && <p className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> Present ({s.present})</p>}
                        {s.names.length === 0 ? (
                          <p className="inline-flex items-center gap-1 text-[12px] text-text-muted"><Info className="h-3.5 w-3.5" /> No one from our group marked present.</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {s.names.map((n, i) => (
                              <span key={i} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"><UserCheck className="h-3 w-3" />{n}</span>
                            ))}
                          </div>
                        )}
                        {s.absent?.length > 0 && (<>
                          <p className="mb-1.5 mt-3 flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300"><XCircle className="h-3.5 w-3.5" /> Absent ({s.absent.length})</p>
                          <div className="flex flex-wrap gap-1.5">
                            {s.absent.map((n, i) => (
                              <span key={i} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"><UserX className="h-3 w-3" />{n}</span>
                            ))}
                          </div>
                        </>)}
                      </div>
                    )}
                  </div>
                );
              })}
                </div>
              </div>
              ))}
            </div>
          )}

          {tab === 'devotees' && (
            <div className="mt-3 overflow-hidden rounded-xl border border-border-light bg-surface lg:grid lg:grid-cols-2">
              {data.byDevotee.map((d, i) => (
                <div key={d.id} className="flex items-center gap-3 border-b border-border-light/60 px-3 py-2.5 last:border-0">
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold ${i < 3 ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-bg-base text-text-muted'}`}>
                    {i < 3 ? <Trophy className="h-3.5 w-3.5" /> : i + 1}
                  </span>
                  <p className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-[12.5px] font-medium text-text-main"><User className="h-3.5 w-3.5 shrink-0 text-text-muted" /><span className="truncate">{shortName(d)}</span></p>
                  <div className="shrink-0 text-right">
                    <p className="inline-flex items-center gap-1 text-[13px] font-semibold text-text-main"><CalendarCheck className="h-3 w-3 text-text-muted" />{d.attended}<span className="text-[11px] font-medium text-text-muted">/{data.sessionCount}</span></p>
                    <p className="flex items-center justify-end gap-0.5 text-[10px] font-medium text-text-muted"><BarChart3 className="h-2.5 w-2.5" />{data.sessionCount ? Math.round((d.attended / data.sessionCount) * 100) : 0}%</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="mt-4 flex items-center justify-center gap-1 text-center text-[11px] text-text-muted"><Info className="h-3 w-3 shrink-0" />Read-only from the Mandal attendance sheet · only devotees under our group (Reference Karyakarta).</p>
        </>
      )}
    </div>
  );
}
