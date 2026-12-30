import React, { useEffect, useMemo, useState } from 'react';
import PageTitle from '../components/PageTitle';
import { BarChart3, Users, Home, Download, Search, ArrowUpDown, Loader2, UserCheck } from 'lucide-react';
import { dataService } from '../services/dataService';
import { computeKaryakartaStats, downloadKaryakartaStatsImage } from '../utils/karyakartaStatsImage';
import { alertError, alertSuccess } from '../utils/sweetAlert';

// Per-karyakarta devotee & family counts for staff (Advanced view). Regular +
// Sadbhav only (Darshan-only excluded), grouped by the follow-up karyakarta.
// A one-tap button turns the whole table into a 4K poster to send on WhatsApp.
export default function KaryakartaStatsPage({ user }) {
  const isStaff = user?.role === 'Admin' || user?.role === 'Sevak';
  const [devotees, setDevotees] = useState(() => dataService.getDevotees());
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('total'); // total | regular | sadbhav | families | name
  const [busy, setBusy] = useState(false);

  useEffect(() => { dataService.init?.(); }, []);
  useEffect(() => {
    const onRefreshed = () => setDevotees([...dataService.getDevotees()]);
    window.addEventListener('ac-data-refreshed', onRefreshed);
    return () => window.removeEventListener('ac-data-refreshed', onRefreshed);
  }, []);

  const stats = useMemo(() => computeKaryakartaStats(devotees), [devotees]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let r = needle ? stats.rows.filter((x) => x.name.toLowerCase().includes(needle)) : stats.rows.slice();
    const cmp = {
      total: (a, b) => b.total - a.total,
      regular: (a, b) => b.regular - a.regular,
      sadbhav: (a, b) => b.sadbhav - a.sadbhav,
      families: (a, b) => b.families - a.families,
      name: (a, b) => a.name.localeCompare(b.name),
    }[sort] || ((a, b) => b.total - a.total);
    // Keep Unassigned at the bottom regardless of sort.
    r.sort((a, b) => (a.unassigned !== b.unassigned ? (a.unassigned ? 1 : -1) : cmp(a, b)));
    return r;
  }, [stats, q, sort]);

  const { totals } = stats;

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const date = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const res = await downloadKaryakartaStatsImage(stats, { date });
      if (res === 'downloaded') alertSuccess('Image saved', 'The karyakarta report image was downloaded.');
    } catch (e) {
      alertError('Could not create image', e?.message || 'Something went wrong while building the image.');
    } finally {
      setBusy(false);
    }
  };

  if (!isStaff) {
    return (
      <div className="mx-auto w-full max-w-3xl px-3 py-10 text-center text-text-muted">
        This dashboard is for karyakartas and admins.
      </div>
    );
  }

  const SUMMARY = [
    { label: 'Karyakartas', value: totals.karyakartas, icon: UserCheck, cls: 'text-primary' },
    { label: 'Devotees', value: totals.total, icon: Users, cls: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Families', value: totals.families, icon: Home, cls: 'text-violet-600 dark:text-violet-400' },
  ];

  const SortBtn = ({ k, children, className = '' }) => (
    <button type="button" onClick={() => setSort(k)}
      className={`inline-flex items-center gap-0.5 ${sort === k ? 'text-text-main' : 'text-text-muted'} ${className}`}>
      {children}
      <ArrowUpDown className={`h-3 w-3 ${sort === k ? 'opacity-100' : 'opacity-30'}`} />
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-4xl px-3 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle icon={BarChart3} title="Karyakarta Stats" sub="Male devotees & families per karyakarta · Regular + Sadbhav" />
        <button type="button" onClick={share} disabled={busy || !stats.rows.length}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[13.5px] font-bold text-white shadow-md shadow-primary/30 transition-transform active:scale-[0.98] disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? 'Preparing…' : 'Download / Share image'}
        </button>
      </div>

      {/* Summary */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {SUMMARY.map((s) => (
          <div key={s.label} className="rounded-xl border border-border-light bg-surface px-3 py-2.5">
            <p className="flex items-center gap-1 text-[11px] font-medium text-text-muted"><s.icon className="h-3.5 w-3.5" />{s.label}</p>
            <p className={`mt-0.5 text-xl font-extrabold tabular-nums ${s.cls}`}>{s.value.toLocaleString('en-IN')}</p>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-3 py-2 dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Regular</p>
          <p className="text-lg font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{totals.regular.toLocaleString('en-IN')}</p>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2 dark:border-amber-900/40 dark:bg-amber-950/20">
          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">Sadbhav</p>
          <p className="text-lg font-extrabold tabular-nums text-amber-700 dark:text-amber-300">{totals.sadbhav.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative mt-3">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search karyakarta…"
          className="w-full rounded-xl border border-border-light bg-surface py-2.5 pl-9 pr-3 text-[13px] font-medium text-text-main outline-none focus:border-primary" />
      </div>

      {/* Table */}
      <div className="mt-3 overflow-hidden rounded-xl border border-border-light bg-surface">
        <div className="grid grid-cols-[1.6rem_1fr_repeat(4,3rem)] items-center gap-1 border-b border-border-light bg-bg-base px-3 py-2 text-[10.5px] font-bold uppercase tracking-wide text-text-muted sm:grid-cols-[2rem_1fr_repeat(4,4rem)]">
          <span>#</span>
          <SortBtn k="name">Karyakarta</SortBtn>
          <SortBtn k="regular" className="justify-end text-right">Reg</SortBtn>
          <SortBtn k="sadbhav" className="justify-end text-right">Sadb</SortBtn>
          <SortBtn k="total" className="justify-end text-right">Total</SortBtn>
          <SortBtn k="families" className="justify-end text-right">Fam</SortBtn>
        </div>
        {rows.length === 0 ? (
          <p className="px-3 py-8 text-center text-[12px] text-text-muted">No karyakartas match.</p>
        ) : rows.map((r, i) => (
          <div key={r.name + i}
            className="grid grid-cols-[1.6rem_1fr_repeat(4,3rem)] items-center gap-1 border-b border-border-light px-3 py-2 text-[12.5px] last:border-0 odd:bg-bg-base/40 sm:grid-cols-[2rem_1fr_repeat(4,4rem)]">
            <span className="text-[11px] font-semibold text-text-muted">{r.unassigned ? '—' : i + 1}</span>
            <span className={`min-w-0 truncate font-semibold ${r.unassigned ? 'italic text-text-muted' : 'text-text-main'}`}>{r.name}</span>
            <span className="text-right font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{r.regular}</span>
            <span className="text-right font-bold tabular-nums text-amber-600 dark:text-amber-400">{r.sadbhav}</span>
            <span className="text-right font-extrabold tabular-nums text-primary">{r.total}</span>
            <span className="text-right font-bold tabular-nums text-violet-600 dark:text-violet-400">{r.families}</span>
          </div>
        ))}
        {/* Grand total */}
        {rows.length > 0 && (
          <div className="grid grid-cols-[1.6rem_1fr_repeat(4,3rem)] items-center gap-1 border-t-2 border-border-light bg-bg-base px-3 py-2.5 text-[13px] sm:grid-cols-[2rem_1fr_repeat(4,4rem)]">
            <span />
            <span className="font-extrabold text-text-main">TOTAL</span>
            <span className="text-right font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">{totals.regular}</span>
            <span className="text-right font-extrabold tabular-nums text-amber-600 dark:text-amber-400">{totals.sadbhav}</span>
            <span className="text-right font-extrabold tabular-nums text-primary">{totals.total}</span>
            <span className="text-right font-extrabold tabular-nums text-violet-600 dark:text-violet-400">{totals.families}</span>
          </div>
        )}
      </div>

      <p className="mt-2 px-1 text-[11px] text-text-muted">
        Counts <b>male</b> Regular &amp; Sadbhav devotees only (Darshan-only excluded), grouped by each devotee's follow-up karyakarta. Families = distinct households.
      </p>
    </div>
  );
}
