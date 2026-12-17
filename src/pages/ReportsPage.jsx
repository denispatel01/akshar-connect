import React, { useMemo, useState } from 'react';
import PageTitle from '../components/PageTitle';
import { Download, Users, MapPin, Activity, Calendar, ShieldCheck, User, FileText, Loader2, BarChart3, Info, Inbox, UserRound, UsersRound, X, FileDown, Home, Cake } from 'lucide-react';
import { SectionTitle, ListCard, ListRow, IconTile, TONES } from '../components/Kit';
import { dataService } from '../services/dataService';
import { alertError } from '../utils/sweetAlert';
import { deriveAge } from '../services/devoteeSchema';
import { isBirthdayWithin } from '../utils/birthdays';
import { downloadReportPdf } from '../utils/reportPdf';

// DOB (YYYY-MM-DD) → dd-MMM-yyyy for the PDF, e.g. 01-Dec-1995.
const reportDob = (dob) => {
  if (!dob) return '';
  const [y, m, d] = String(dob).split('-');
  if (!y) return '';
  const mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m - 1] || '';
  return `${d}-${mon}-${y}`;
};

const isYuva = (d) => {
  const g = String(d.gender || '').toLowerCase();
  if (g !== 'male' && g !== 'm') return false;
  const age = deriveAge(d.dob);
  return age !== '' && age >= 15 && age <= 45;
};

// "01-Dec-1995 (29)" — DOB with age in brackets, for PDF columns.
const reportDobAge = (dob) => {
  const base = reportDob(dob);
  if (!base) return '';
  const age = deriveAge(dob);
  return age !== '' ? `${base} (${age})` : base;
};
// Relation label for the "with family members" report.
const relationLabel = (d) => (d.type === 'Primary' ? 'Head' : (d.relation || 'Member'));

// Defined at module scope (NOT inside ReportsPage) so their identity is stable
// across renders — otherwise a state change on click remounts the list and the
// first click is lost, forcing a double-click.
function Card({ title, count, icon: Icon, tone = 'orange', onClick, hint }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick}
      className={`min-w-0 rounded-xl border bg-surface px-2.5 py-2 text-left transition-all ${onClick ? 'cursor-pointer border-primary/30 hover:border-primary active:scale-[.99]' : 'border-border-light'}`}>
      <span className="flex items-center gap-1.5 text-[10.5px] text-text-muted">
        <IconTile icon={Icon} tone={tone} size="xs" />
        <span className="truncate">{title}</span>
      </span>
      <span className="mt-1 block text-[17px] font-semibold leading-tight text-text-main">{count}</span>
      {hint && <span className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-primary"><FileDown className="h-3 w-3" /> {hint}</span>}
    </Tag>
  );
}

function StatList({ title, sub, data, icon, tone = 'orange', rowIcon, rowTone = 'slate', isComplex, onRowClick }) {
  const sorted = Object.entries(data).sort((a, b) => {
    const aVal = isComplex ? a[1].devotees : a[1];
    const bVal = isComplex ? b[1].devotees : b[1];
    return bVal - aVal;
  });
  return (
    <div className="flex h-full flex-col animate-fade-in">
      <SectionTitle icon={icon} tone={tone} title={title} sub={sub}
        right={<span className="inline-flex items-center gap-1 text-[11px] text-text-muted"><BarChart3 className="h-3 w-3" /> {sorted.length}</span>}
        className="mb-2" />
      <ListCard className="max-h-[340px] overflow-auto">
        {sorted.length > 0 ? sorted.map(([key, val]) => (
          <ListRow key={key} icon={rowIcon} tone={rowTone} title={key}
            onClick={onRowClick ? () => onRowClick(key) : undefined}
            right={isComplex ? (
              <span className="flex shrink-0 gap-1">
                <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${TONES.orange.pill}`} title="Devotees"><User className="h-2.5 w-2.5" />{val.devotees}</span>
                <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${TONES.purple.pill}`} title="Families"><Home className="h-2.5 w-2.5" />{val.families.size}</span>
              </span>
            ) : (
              <span className={`inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${TONES.orange.pill}`}><Users className="h-2.5 w-2.5" />{val}</span>
            )} />
        )) : (
          <p className="flex items-center justify-center gap-1.5 p-4 text-[12px] text-text-muted"><Inbox className="h-3.5 w-3.5" /> No data available.</p>
        )}
      </ListCard>
    </div>
  );
}

export default function ReportsPage({ setActivePage }) {
  const devotees = dataService.getDevotees();

  // Which report is currently being generated (its label), for the busy overlay.
  const [busy, setBusy] = useState(null);
  // Karyakarta chosen for a report — opens a chooser (heads only vs with members).
  const [kkChoice, setKkChoice] = useState(null);

  // Tap a row / card → build and download an attractive PDF of that group.
  const makeReport = async (rows, title, subtitle, columns) => {
    if (busy) return;
    if (!rows || rows.length === 0) return;
    setBusy(title);
    try {
      await downloadReportPdf({ title, subtitle, rows, columns });
    } catch (e) {
      // Email the admin the detail so it can be diagnosed.
      dataService.reportError({ message: 'PDF report failed: ' + (e?.message || e), stack: e?.stack, page: 'reports:' + title });
      alertError('Could not generate PDF', (e?.message || String(e)));
    } finally {
      setBusy(null);
    }
  };

  const stats = useMemo(() => {
    const s = {
      total: devotees.length,
      active: 0,
      yuva: 0,
      karyakartaStats: {},
      areaStats: {},
      wingStats: {},
      bloodGroups: {},
      upcomingBirthdays: 0,
    };

    devotees.forEach(d => {
      if (d.status !== 'Inactive') s.active++;
      if (isYuva(d)) s.yuva++;

      if (d.followupKaryakarta) {
        if (!s.karyakartaStats[d.followupKaryakarta]) s.karyakartaStats[d.followupKaryakarta] = { devotees: 0, families: new Set() };
        s.karyakartaStats[d.followupKaryakarta].devotees++;
        if (d.familyId) s.karyakartaStats[d.followupKaryakarta].families.add(d.familyId);
        else s.karyakartaStats[d.followupKaryakarta].families.add('ID_'+d.id);
      }
      
      if (d.area) {
        s.areaStats[d.area] = (s.areaStats[d.area] || 0) + 1;
      }
      
      if (d.wing) {
        s.wingStats[d.wing] = (s.wingStats[d.wing] || 0) + 1;
      }

      if (d.bloodGroup) {
        s.bloodGroups[d.bloodGroup] = (s.bloodGroups[d.bloodGroup] || 0) + 1;
      }

      if (d.dob && isBirthdayWithin(d.dob, 30)) {
        s.upcomingBirthdays++;
      }
    });

    return s;
  }, [devotees]);

  const exportCSV = () => {
    if (devotees.length === 0) return;
    const headers = ['ID', 'Name', 'Mobile', 'Area', 'Blood Group', 'Wing', 'Follow-up Karyakarta', 'Status', 'Updated By'];
    const rows = devotees.map(d => [
      d.id,
      `"${(d.name || '').replace(/"/g, '""')}"`,
      d.mobile || '',
      `"${(d.area || '').replace(/"/g, '""')}"`,
      d.bloodGroup || '',
      d.wing || '',
      `"${(d.followupKaryakarta || '').replace(/"/g, '""')}"`,
      d.status || '',
      `"${(d.updatedBy || '').replace(/"/g, '""')}"`
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `devotees_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="w-full mx-auto max-w-[1500px] px-4 py-6 sm:px-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <PageTitle emoji="📊" title="Reports & Insights" sub={<>Analytics and data export for your mandal.</>} />
        <button
          onClick={exportCSV}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-hover transition-all"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2 mb-5">
        <Card title="Total Devotees" count={stats.total} icon={Users} tone="blue" />
        <Card title="Active Devotees" count={stats.active} icon={Activity} tone="green" />
        <Card title="Yuvak (15–45 age)" count={stats.yuva} icon={User} tone="purple"
          hint="Tap to download PDF"
          onClick={() => makeReport(
            devotees.filter(isYuva),
            'Yuvak Report (15-45 age)',
            'Adajan Satsang Mandal',
            [
              { header: '#', get: (_d, i) => String(i + 1), width: 26, halign: 'center' },
              { header: 'Full Name', get: (d) => d.name || '' },
              { header: 'DOB (Age)', get: (d) => reportDobAge(d.dob), width: 110 },
              { header: 'Mobile', get: (d) => d.mobile || '', width: 78 },
              { header: 'Address', get: (d) => [d.address, d.area].filter(Boolean).join(', ') },
            ],
          )} />
        <Card title="Upcoming Birthdays" count={stats.upcomingBirthdays} icon={Cake} tone="pink" />
        <Card title="Total Areas" count={Object.keys(stats.areaStats).length} icon={MapPin} tone="amber" />
      </div>

      <div className="mb-3 flex items-center gap-1.5 rounded-lg border border-border-light bg-bg-base px-3 py-2">
        <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
        <p className="text-[11.5px] text-text-muted">Tap any name below to download an attractive PDF report of that group.</p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        <StatList title="By Karyakarta" sub="Devotees & families per karyakarta" data={stats.karyakartaStats} icon={ShieldCheck} tone="purple" rowIcon={UserRound} rowTone="purple" isComplex={true}
          onRowClick={(k) => setKkChoice(k)} />
        <StatList title="By Area" sub="Devotees per area" data={stats.areaStats} icon={MapPin} tone="amber" rowIcon={MapPin} rowTone="amber"
          onRowClick={(k) => makeReport(devotees.filter(d => (d.area || '') === k), `Area — ${k}`, 'Devotees in this area')} />
      </div>

      {/* Karyakarta report chooser (#83) */}
      {kkChoice && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={() => setKkChoice(null)}>
          <div className="w-full max-w-sm rounded-xl bg-surface p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <SectionTitle icon={ShieldCheck} tone="purple" title={kkChoice} sub="Choose which PDF to download" />
            <ListCard className="mt-4">
              <button
                onClick={() => {
                  const rows = devotees.filter(d => (d.followupKaryakarta || '') === kkChoice && d.type === 'Primary');
                  setKkChoice(null);
                  makeReport(rows, `Karyakarta — ${kkChoice} (Family Heads)`, 'Family heads only', [
                    { header: '#', get: (_d, i) => String(i + 1), width: 26, halign: 'center' },
                    { header: 'Full Name', get: (d) => d.name || '' },
                    { header: 'DOB (Age)', get: (d) => reportDobAge(d.dob), width: 110 },
                    { header: 'Mobile', get: (d) => d.mobile || '', width: 78 },
                    { header: 'Address', get: (d) => [d.address, d.area].filter(Boolean).join(', ') },
                  ]);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-surface-hover">
                <IconTile icon={UserRound} tone="orange" />
                <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium text-text-main">Only family heads</span><span className="block text-[11px] text-text-muted">One row per family</span></span>
                <FileDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
              </button>
              <button
                onClick={() => {
                  const rows = devotees
                    .filter(d => (d.followupKaryakarta || '') === kkChoice)
                    .sort((a, b) => {
                      const fa = a.familyId || a.id, fb = b.familyId || b.id;
                      if (fa !== fb) return String(fa).localeCompare(String(fb));
                      return (a.type === 'Primary' ? 0 : 1) - (b.type === 'Primary' ? 0 : 1); // head first
                    });
                  setKkChoice(null);
                  makeReport(rows, `Karyakarta — ${kkChoice} (With Family)`, 'Family heads with members', [
                    { header: '#', get: (_d, i) => String(i + 1), width: 26, halign: 'center' },
                    { header: 'Full Name', get: (d) => d.name || '' },
                    { header: 'Relation', get: (d) => relationLabel(d), width: 70 },
                    { header: 'DOB (Age)', get: (d) => reportDobAge(d.dob), width: 100 },
                    { header: 'Mobile', get: (d) => d.mobile || '', width: 78 },
                    { header: 'Address', get: (d) => [d.address, d.area].filter(Boolean).join(', ') },
                  ]);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-surface-hover">
                <IconTile icon={UsersRound} tone="green" />
                <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-medium text-text-main">With family members</span><span className="block text-[11px] text-text-muted">Includes a Relation column</span></span>
                <FileDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
              </button>
            </ListCard>
            <button onClick={() => setKkChoice(null)} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-border-light bg-bg-base px-4 py-2 text-[12.5px] font-semibold text-text-muted hover:text-text-main"><X className="h-3.5 w-3.5" /> Cancel</button>
          </div>
        </div>
      )}

      {busy && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-[1px]">
          <div className="flex flex-col items-center gap-3 rounded-xl bg-surface px-8 py-6 shadow-2xl">
            <Loader2 className="h-8 w-8 text-primary animate-spin" />
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-text-main"><FileText className="h-3.5 w-3.5 text-primary" /> Preparing PDF…</p>
            <p className="text-[11.5px] text-text-muted">{busy}</p>
          </div>
        </div>
      )}
    </div>
  );
}
