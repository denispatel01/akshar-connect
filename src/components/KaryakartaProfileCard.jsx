import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Loader2, Users, Home, Star, Cake, UserPlus, MapPin, CalendarClock, BookOpen, HandHeart } from 'lucide-react';
import { dataService } from '../services/dataService';
import { computeKaryakartaProfile, downloadKaryakartaProfileImage } from '../utils/karyakartaProfile';
import { alertError, alertSuccess } from '../utils/sweetAlert';

const fmtDate = (d) => {
  if (!d) return '—';
  const t = new Date(d); if (isNaN(t)) return String(d);
  return t.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const R_REG = ['reach-active'], R_SAD = ['reach-moderate', 'reach-50'], R_DAR = ['reach-unknown'];
const R_EXD = ['reach-active', 'reach-moderate', 'reach-50'];
const R_ALL = ['reach-active', 'reach-moderate', 'reach-50', 'reach-unknown'];

// Full single-karyakarta profile (male devotees only), opened from the Stats
// list. All list-derived counts are instant; activity loads async from live.
// onFilter({ reach, tags, area }) opens the Devotees tab filtered (optional).
export default function KaryakartaProfileCard({ kkKey, devotees, onClose, onFilter }) {
  const profile = useMemo(() => computeKaryakartaProfile(devotees || dataService.getDevotees(), kkKey), [devotees, kkKey]);
  const [activity, setActivity] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!profile.ownId) { setActivity({}); return; }
      try {
        const [sw, seva] = await Promise.all([
          dataService.getAllSwadhyay ? dataService.getAllSwadhyay().catch(() => []) : Promise.resolve([]),
          dataService.getSeva ? dataService.getSeva({ karyakartaId: profile.ownId }).catch(() => []) : Promise.resolve([]),
        ]);
        const mine = (sw || []).filter((r) => String(r.devoteeId) === String(profile.ownId));
        const latest = (pred) => mine.filter(pred).map((r) => r.date).filter(Boolean).sort().slice(-1)[0] || '';
        const sevaMine = (seva || []).filter((e) => String(e.karyakartaId) === String(profile.ownId));
        const lastSeva = sevaMine
          .map((e) => ({ date: e.date || e.createdOn, where: e.visitedName || e.where || '' }))
          .filter((x) => x.date).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-1)[0] || null;
        if (alive) setActivity({
          bhajan: latest((r) => Number(r.bhajanMin) > 0),
          shravan: latest((r) => Number(r.listenMin) > 0),
          reading: latest((r) => Number(r.readMin) > 0),
          seva: lastSeva,
        });
      } catch { if (alive) setActivity({}); }
    })();
    return () => { alive = false; };
  }, [profile.ownId]);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const res = await downloadKaryakartaProfileImage(profile, { date, activity: activity || {} });
      if (res === 'downloaded') alertSuccess('Image saved', 'The karyakarta profile image was downloaded.');
    } catch (e) {
      alertError('Could not create image', e?.message || 'Something went wrong.');
    } finally { setBusy(false); }
  };

  const flt = (f) => onFilter && onFilter(f);
  const Tile = ({ label, value, sub, cls = 'text-text-main', soft = 'bg-surface', onClick }) => (
    <button type="button" disabled={!onClick} onClick={onClick || undefined}
      className={`w-full rounded-xl border border-border-light px-3 py-2.5 text-left ${soft} ${onClick ? 'transition hover:border-primary/50 active:scale-[0.98]' : ''}`}>
      <p className="text-[11px] font-medium text-text-muted">{label}</p>
      <p className={`mt-0.5 text-2xl font-extrabold tabular-nums leading-none ${cls}`}>{value}</p>
      {sub != null && <p className="mt-1 text-[11px] font-semibold text-text-muted">{sub}</p>}
    </button>
  );

  const p = profile;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm sm:p-6" onClick={onClose}>
      <div className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-bg-base shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Header — fixed; only the body below scrolls */}
        <div className="flex shrink-0 items-start justify-between gap-2 bg-gradient-to-br from-amber-400 to-orange-600 px-4 py-3.5 text-white">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">Karyakarta Profile</p>
            <h2 className="truncate text-xl font-extrabold">{p.name}</h2>
            <p className="mt-0.5 text-[12px] font-semibold text-white/90">
              {p.area ? `${p.area} · ` : ''}{p.exDarshan.n} devotees · {p.families} families · {p.reachPct}% Regular
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button onClick={share} disabled={busy} title="Download / Share"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-3 py-2 text-[12.5px] font-bold backdrop-blur hover:bg-white/30 disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}<span className="hidden sm:inline">{busy ? 'Preparing…' : 'Image'}</span>
            </button>
            <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-white/20 hover:bg-white/30"><X className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
          {/* HERO — Regular male + families */}
          <button type="button" disabled={!onFilter} onClick={() => flt({ reach: R_REG })}
            className={`flex w-full items-end justify-between rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 px-5 py-4 text-left text-white shadow-md ${onFilter ? 'transition active:scale-[0.99]' : ''}`}>
            <div>
              <p className="text-[12px] font-bold uppercase tracking-wide text-white/85">Regular male devotees</p>
              <p className="text-6xl font-extrabold leading-none">{p.regular.n}</p>
            </div>
            <div className="text-right">
              <p className="text-4xl font-extrabold leading-none">{p.regular.f}</p>
              <p className="text-[12px] font-semibold text-white/85">families</p>
            </div>
          </button>

          {/* Reach tiles */}
          <div className="grid grid-cols-2 gap-2">
            <Tile label="Sadbhav male" value={p.sadbhav.n} sub={`${p.sadbhav.f} families`} cls="text-amber-600 dark:text-amber-400" soft="bg-amber-50/60 dark:bg-amber-950/20" onClick={() => flt({ reach: R_SAD })} />
            <Tile label="Darshan only male" value={p.darshan.n} sub={`${p.darshan.f} families`} cls="text-slate-600 dark:text-slate-300" soft="bg-slate-50 dark:bg-slate-900/30" onClick={() => flt({ reach: R_DAR })} />
            <Tile label="Total male" value={p.all.n} sub={`${p.all.f} families`} onClick={() => flt({ reach: R_ALL })} />
            <Tile label="Total excl. Darshan" value={p.exDarshan.n} sub={`${p.exDarshan.f} families`} cls="text-primary" onClick={() => flt({ reach: R_EXD })} />
          </div>

          {/* Roles */}
          <div className="grid grid-cols-3 gap-2">
            <Tile label="Ambrish" value={p.roles.ambrish} cls="text-violet-600 dark:text-violet-400" soft="bg-violet-50/60 dark:bg-violet-950/20" onClick={() => flt({ reach: R_ALL, tags: ['ambrish'] })} />
            <Tile label="Karyakarta" value={p.roles.karyakarta} cls="text-primary" onClick={() => flt({ reach: R_ALL, tags: ['karyakarta'] })} />
            <Tile label="Swayam Sevak" value={p.roles.swayam} cls="text-blue-600 dark:text-blue-400" soft="bg-blue-50/60 dark:bg-blue-950/20" onClick={() => flt({ reach: R_ALL, tags: ['swayam-sevak'] })} />
          </div>

          {/* Extras */}
          <div className="grid grid-cols-4 gap-2">
            <Tile label="Reach %" value={`${p.reachPct}%`} cls="text-emerald-600 dark:text-emerald-400" soft="bg-emerald-50/60 dark:bg-emerald-950/20" />
            <Tile label="Priority" value={p.priority} cls="text-pink-600 dark:text-pink-400" soft="bg-pink-50/60 dark:bg-pink-950/20" />
            <Tile label="Birthdays (mo)" value={p.bdayMonth} cls="text-primary" />
            <Tile label="New (30d)" value={p.new30} cls="text-blue-600 dark:text-blue-400" soft="bg-blue-50/60 dark:bg-blue-950/20" />
          </div>
          {(p.gaps.missingMobile > 0 || p.gaps.untagged > 0) && (
            <p className="rounded-xl bg-rose-50/70 px-3 py-2 text-[11.5px] font-medium text-rose-700 dark:bg-rose-950/20 dark:text-rose-300">
              Data gaps: {p.gaps.missingMobile} missing mobile · {p.gaps.untagged} not-yet-rated
            </p>
          )}

          {/* Area + Age */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-border-light bg-surface p-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-extrabold text-blue-600 dark:text-blue-400"><MapPin className="h-4 w-4" />Area-wise</p>
              {p.areas.length ? p.areas.slice(0, 10).map((a) => (
                <button key={a.name} type="button" disabled={!onFilter || a.name === '—'} onClick={() => flt({ reach: R_EXD, area: a.name })}
                  className={`flex w-full items-center justify-between border-b border-border-light py-1 text-[12.5px] last:border-0 ${onFilter && a.name !== '—' ? 'hover:text-primary' : ''}`}>
                  <span className="min-w-0 truncate text-left text-text-main">{a.name}</span>
                  <span className="font-bold tabular-nums text-text-main">{a.n}</span>
                </button>
              )) : <p className="py-1 text-[12px] text-text-muted">—</p>}
            </div>
            <div className="rounded-xl border border-border-light bg-surface p-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-extrabold text-violet-600 dark:text-violet-400"><Users className="h-4 w-4" />Age-wise</p>
              {p.ages.filter((a) => a.n > 0).length ? p.ages.filter((a) => a.n > 0).map((a) => (
                <div key={a.band} className="flex items-center justify-between border-b border-border-light py-1 text-[12.5px] last:border-0">
                  <span className="text-text-main">{a.band}</span>
                  <span className="font-bold tabular-nums text-text-main">{a.n}</span>
                </div>
              )) : <p className="py-1 text-[12px] text-text-muted">—</p>}
            </div>
          </div>

          {/* Activity */}
          <div className="rounded-xl border border-border-light bg-surface p-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-extrabold text-primary"><CalendarClock className="h-4 w-4" />{p.ownName}'s activity</p>
            {activity === null ? (
              <p className="py-2 text-[12px] text-text-muted"><Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" />Loading…</p>
            ) : (
              <div className="space-y-0.5 text-[12.5px]">
                {[['Last Bhajan', fmtDate(activity.bhajan), BookOpen],
                  ['Last Shravan', fmtDate(activity.shravan), HandHeart],
                  ['Last Reading', fmtDate(activity.reading), BookOpen],
                  ['Last Seva', activity.seva ? `${fmtDate(activity.seva.date)}${activity.seva.where ? ' · ' + activity.seva.where : ''}` : '—', HandHeart]].map(([l, v, Icon]) => (
                  <div key={l} className="flex items-center justify-between border-b border-border-light py-1.5 last:border-0">
                    <span className="flex items-center gap-1.5 text-text-muted"><Icon className="h-3.5 w-3.5" />{l}</span>
                    <span className="font-semibold text-text-main">{v}</span>
                  </div>
                ))}
              </div>
            )}
            {!p.ownId && <p className="mt-1 text-[11px] text-text-muted">Could not match this karyakarta's own record for activity.</p>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
