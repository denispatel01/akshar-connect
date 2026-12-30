import React, { useEffect, useMemo, useState } from 'react';
import PageTitle from '../components/PageTitle';
import { BarChart3, Users, Home, Download, Search, ArrowUpDown, Loader2, UserCheck } from 'lucide-react';
import { dataService } from '../services/dataService';
import { computeKaryakartaStats, downloadKaryakartaStatsImage } from '../utils/karyakartaStatsImage';
import { alertError, alertSuccess } from '../utils/sweetAlert';

// Per-karyakarta devotee & family counts for staff (Advanced view), split into
// Yuvako and Balako sections. Male Regular + Sadbhav only (Darshan-only &
// Female excluded). A one-tap button turns it into a 4K poster for WhatsApp.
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
  const { totals } = stats;

  const cmp = {
    total: (a, b) => b.total - a.total,
    regular: (a, b) => b.regular - a.regular,
    sadbhav: (a, b) => b.sadbhav - a.sadbhav,
    families: (a, b) => b.families - a.families,
    name: (a, b) => a.name.localeCompare(b.name),
  };

  const sections = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const sorter = cmp[sort] || cmp.total;
    return stats.sections.map((sec) => {
      let rows = needle ? sec.rows.filter((x) => x.name.toLowerCase().includes(needle)) : sec.rows.slice();
      rows.sort((a, b) => (a.unassigned !== b.unassigned ? (a.unassigned ? 1 : -1) : sorter(a, b)));
      return { ...sec, filtered: rows };
    });
  }, [stats, q, sort]);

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

  const GRID = 'grid grid-cols-[1.6rem_1fr_repeat(4,3rem)] items-center gap-1 sm:grid-cols-[2rem_1fr_repeat(4,4rem)]';
  const accentOf = (key) => key === 'balako'
    ? { bar: 'bg-blue-500', chip: 'text-blue-600 dark:text-blue-300', soft: 'bg-blue-50/70 dark:bg-blue-950/20' }
    : { bar: 'bg-primary', chip: 'text-primary', soft: 'bg-orange-50/70 dark:bg-orange-950/20' };

  return (
    <div className="mx-auto w-full max-w-4xl px-3 py-3 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle icon={BarChart3} title="Karyakarta Stats" sub="Yuvako & Balako · male devotees & families · Regular + Sadbhav" />
        <button type="button" onClick={share} disabled={busy || !stats.sections.length}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[13.5px] font-bold text-white shadow-md shadow-primary/30 transition-transform active:scale-[0.98] disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {busy ? 'Preparing…' : 'Download / Share image'}
        </button>
      </div>

      {/* Overall summary */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {SUMMARY.map((s) => (
          <div key={s.label} className="rounded-xl border border-border-light bg-surface px-3 py-2.5">
            <p className="flex items-center gap-1 text-[11px] font-medium text-text-muted"><s.icon className="h-3.5 w-3.5" />{s.label}</p>
            <p className={`mt-0.5 text-xl font-extrabold tabular-nums ${s.cls}`}>{s.value.toLocaleString('en-IN')}</p>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative mt-3">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search karyakarta…"
          className="w-full rounded-xl border border-border-light bg-surface py-2.5 pl-9 pr-3 text-[13px] font-medium text-text-main outline-none focus:border-primary" />
      </div>

      {/* Sections */}
      {sections.map((sec) => {
        const a = accentOf(sec.key);
        return (
          <div key={sec.key} className="mt-4 overflow-hidden rounded-xl border border-border-light bg-surface">
            {/* Section header */}
            <div className={`flex items-center justify-between gap-2 border-b border-border-light px-3 py-2.5 ${a.soft}`}>
              <div className="flex items-center gap-2">
                <span className={`h-5 w-1.5 rounded-full ${a.bar}`} />
                <span className={`text-[15px] font-extrabold ${a.chip}`}>{sec.label}</span>
              </div>
              <span className="text-[11px] font-medium text-text-muted">
                {sec.rows.filter((r) => !r.unassigned).length} karyakarta · {sec.subtotal.total} devotees · {sec.subtotal.families} families
              </span>
            </div>
            {/* Column header */}
            <div className={`${GRID} border-b border-border-light bg-bg-base px-3 py-2 text-[10.5px] font-bold uppercase tracking-wide text-text-muted`}>
              <span>#</span>
              <SortBtn k="name">Karyakarta</SortBtn>
              <SortBtn k="regular" className="justify-end text-right">Reg</SortBtn>
              <SortBtn k="sadbhav" className="justify-end text-right">Sadb</SortBtn>
              <SortBtn k="total" className="justify-end text-right">Total</SortBtn>
              <SortBtn k="families" className="justify-end text-right">Fam</SortBtn>
            </div>
            {sec.filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-[12px] text-text-muted">No karyakartas match.</p>
            ) : sec.filtered.map((r, i) => (
              <div key={r.name + i} className={`${GRID} border-b border-border-light px-3 py-2 text-[12.5px] last:border-0 odd:bg-bg-base/40`}>
                <span className="text-[11px] font-semibold text-text-muted">{r.unassigned ? '—' : i + 1}</span>
                <span className={`min-w-0 truncate font-semibold ${r.unassigned ? 'italic text-text-muted' : 'text-text-main'}`}>{r.name}</span>
                <span className="text-right font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{r.regular}</span>
                <span className="text-right font-bold tabular-nums text-amber-600 dark:text-amber-400">{r.sadbhav}</span>
                <span className="text-right font-extrabold tabular-nums text-primary">{r.total}</span>
                <span className="text-right font-bold tabular-nums text-violet-600 dark:text-violet-400">{r.families}</span>
              </div>
            ))}
            {/* Section subtotal */}
            <div className={`${GRID} border-t-2 border-border-light px-3 py-2.5 text-[13px] ${a.soft}`}>
              <span />
              <span className={`font-extrabold ${a.chip}`}>{sec.label} total</span>
              <span className="text-right font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">{sec.subtotal.regular}</span>
              <span className="text-right font-extrabold tabular-nums text-amber-600 dark:text-amber-400">{sec.subtotal.sadbhav}</span>
              <span className="text-right font-extrabold tabular-nums text-primary">{sec.subtotal.total}</span>
              <span className="text-right font-extrabold tabular-nums text-violet-600 dark:text-violet-400">{sec.subtotal.families}</span>
            </div>
          </div>
        );
      })}

      {/* Grand total */}
      <div className={`${GRID} mt-3 rounded-xl border border-border-light bg-bg-base px-3 py-3 text-[13.5px]`}>
        <span />
        <span className="font-extrabold text-text-main">GRAND TOTAL</span>
        <span className="text-right font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">{totals.regular}</span>
        <span className="text-right font-extrabold tabular-nums text-amber-600 dark:text-amber-400">{totals.sadbhav}</span>
        <span className="text-right font-extrabold tabular-nums text-primary">{totals.total}</span>
        <span className="text-right font-extrabold tabular-nums text-violet-600 dark:text-violet-400">{totals.families}</span>
      </div>

      <p className="mt-2 px-1 text-[11px] text-text-muted">
        Counts <b>male</b> Regular &amp; Sadbhav devotees only (Darshan-only excluded), grouped by follow-up karyakarta.
        <b> Balako</b> = Tarak Makwana &amp; Ankit Modi's Bal devotees; <b>Yuvako</b> = everyone else. Families = distinct households.
      </p>
    </div>
  );
}
