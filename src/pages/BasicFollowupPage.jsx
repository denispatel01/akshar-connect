import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, StickyNote } from 'lucide-react';
import { dataService } from '../services/dataService';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { buildDrive, eventsNewestFirst, outcomeTone, TONE_CLS, TONE_EMOJI, isContacted } from '../utils/drive';
import { Card, Avatar, ContactButtons, Chips, SearchBox, PageHeader, Ring, firstName, fmtDay } from '../components/BasicUi';

// ─────────────────────────────────────────────────────────────────────────────
// Basic Follow-up — pick a drive, then work down a simple "Waiting" list: Call or
// WhatsApp, then tap the answer (Coming / Maybe / …). Done people move to "Done".
// No event editing here (that stays in Advanced). Sevaks see only their families.
// ─────────────────────────────────────────────────────────────────────────────

const TYPE_EMOJI = { Samaiyo: '🚌', Sabha: '🪔', Seva: '🙌', Ghari: '🕰️', Shibir: '⛺', Utsav: '🎉' };
const typeEmoji = (t) => TYPE_EMOJI[t] || '📣';

function inviteText(d, ev) {
  const when = [fmtDay(ev.date), ev.time].filter(Boolean).join(', ');
  return `🙏 Jay Swaminarayan ${firstName(d.name)}!\n\n${ev.title}${when ? `\n📅 ${when}` : ''}${ev.venue ? `\n📍 ${ev.venue}` : ''}\n\nPlease let us know if you can come. 🙏`;
}

function PersonCard({ d, f, drive, onSave }) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState(f?.remark || '');
  useEffect(() => { setNote(f?.remark || ''); }, [f?.remark]);
  const outcome = f?.outcome || '';
  return (
    <div className="py-3">
      <div className="flex items-center gap-3">
        <Avatar id={d.id} name={d.name} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5">
            <span className="truncate text-sm font-bold text-text-main">{d.name}</span>
            {d.external && <span className="shrink-0 rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 dark:bg-violet-950 dark:text-violet-300">External</span>}
          </p>
          <p className="truncate text-[11px] text-text-muted">
            {outcome ? <b className="text-text-main">{TONE_EMOJI[outcomeTone(outcome)]} {outcome}</b> : isContacted(f) ? '✔️ Contacted' : '⏳ Waiting'}
            {d.area ? ` · ${d.area}` : ''}{f?.contactedBy && isContacted(f) ? ` · by ${firstName(f.contactedBy)}` : ''}
          </p>
        </div>
        <ContactButtons d={d} waText={inviteText(d, drive.ev)} />
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5 pl-[52px]">
        {drive.outcomes.map(o => {
          const on = outcome === o;
          return (
            <button key={o} onClick={() => onSave(d, { outcome: on ? '' : o, ...(on ? {} : (f?.call || f?.inPerson || f?.message ? {} : { call: true })) })}
              aria-pressed={on}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${on ? TONE_CLS[outcomeTone(o)] + ' ring-2 ring-offset-1 ring-offset-surface ring-current' : 'border-border-light bg-surface text-text-main hover:border-primary'}`}>
              {TONE_EMOJI[outcomeTone(o)]} {o}
            </button>
          );
        })}
        <button onClick={() => setNoteOpen(v => !v)} title="Add a note"
          className={`flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-bold ${f?.remark ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300' : 'border-border-light bg-surface text-text-muted hover:border-primary'}`}>
          <StickyNote className="h-3.5 w-3.5" /> {f?.remark ? 'Note' : 'Add note'}
        </button>
      </div>
      {f?.remark && !noteOpen && <p className="mt-1.5 pl-[52px] text-[11px] italic text-text-muted">“{f.remark}”</p>}
      {noteOpen && (
        <div className="mt-2 flex gap-2 pl-[52px]">
          <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Will confirm on Friday"
            onKeyDown={(e) => { if (e.key === 'Enter') { onSave(d, { remark: note.trim() }); setNoteOpen(false); } }}
            className="min-w-0 flex-1 rounded-xl border border-border-light bg-bg-base px-3 py-2 text-xs text-text-main outline-none focus:border-primary" />
          <button onClick={() => { onSave(d, { remark: note.trim() }); setNoteOpen(false); }}
            className="rounded-xl bg-primary px-3 text-xs font-bold text-white hover:bg-primary-hover">Save</button>
        </div>
      )}
    </div>
  );
}

export default function BasicFollowupPage({ user, openEventId = null }) {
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

  const [eventId, setEventId] = useState(openEventId);
  useEffect(() => { if (openEventId) setEventId(openEventId); }, [openEventId]);
  useEffect(() => { window.scrollTo?.(0, 0); document.querySelector('main')?.scrollTo?.(0, 0); }, [eventId]);

  // Every drive with the signed-in person's share of it.
  const drives = useMemo(() => eventsNewestFirst().map(ev => buildDrive(ev, mine, user)).filter(dr => dr.total > 0), [mine, user, tick]);
  const drive = useMemo(() => {
    if (!eventId) return null;
    const ev = (dataService.getEvents() || []).find(e => e.id === eventId);
    return ev ? buildDrive(ev, mine, user) : null;
  }, [eventId, mine, user, tick]);

  const [tab, setTab] = useState('waiting');
  const [q, setQ] = useState('');
  useEffect(() => { setTab('waiting'); setQ(''); }, [eventId]);

  const save = (d, patch) => {
    const prev = drive.fmap[d.id] || {};
    dataService.saveFollowup(drive.ev.id, d.id, { ...prev, ...patch });
    setTick(t => t + 1);
  };

  // ── Drive list ────────────────────────────────────────────────────────────
  if (!drive) {
    const cutoff = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
    const active = drives.filter(dr => String(dr.ev.date || '') >= cutoff);
    const older = drives.filter(dr => String(dr.ev.date || '') < cutoff);
    const DriveCard = ({ dr }) => {
      const pct = dr.total ? Math.round((dr.done / dr.total) * 100) : 0;
      return (
        <button onClick={() => setEventId(dr.ev.id)} className="w-full text-left">
          <Card className="flex items-center gap-4 p-4 transition-colors hover:border-primary">
            <Ring pct={pct} size={58} inner={44} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-black text-text-main">{typeEmoji(dr.ev.type)} {dr.ev.title}</p>
              <p className="truncate text-[11px] text-text-muted">{fmtDay(dr.ev.date)}{dr.ev.venue ? ` · ${dr.ev.venue}` : ''}</p>
              <p className="mt-1 text-xs">
                {dr.pending.length
                  ? <span className="font-bold text-amber-600">⏳ {dr.pending.length} waiting</span>
                  : <span className="font-bold text-emerald-600">🎉 All done</span>}
                <span className="text-text-muted"> · {dr.done}/{dr.total} contacted</span>
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-text-muted" />
          </Card>
        </button>
      );
    };
    return (
      <div className="mx-auto w-full max-w-3xl px-3 pt-4 sm:px-6 sm:pt-6">
        <PageHeader emoji="📞" title="Follow-up" sub={isScopedUser(user) ? 'Your families in each drive — tap one to start calling.' : 'Tap a drive to start calling.'} />
        {!drives.length && (
          <Card className="p-10 text-center"><p className="text-3xl">📭</p><p className="mt-2 text-sm font-semibold text-text-muted">No follow-up drives for your families yet.</p></Card>
        )}
        {active.length > 0 && <p className="mb-2 px-1 text-xs font-black uppercase tracking-wide text-text-muted">Now</p>}
        <div className="space-y-2.5">{active.map(dr => <DriveCard key={dr.ev.id} dr={dr} />)}</div>
        {older.length > 0 && (
          <details className="mt-5">
            <summary className="mb-2 cursor-pointer list-none px-1 text-xs font-black uppercase tracking-wide text-text-muted">Earlier drives ({older.length}) ▾</summary>
            <div className="space-y-2.5">{older.map(dr => <DriveCard key={dr.ev.id} dr={dr} />)}</div>
          </details>
        )}
        <div className="h-8" />
      </div>
    );
  }

  // ── One drive ─────────────────────────────────────────────────────────────
  const pct = drive.total ? Math.round((drive.done / drive.total) * 100) : 0;
  const t = q.trim().toLowerCase();
  const list = (tab === 'waiting' ? drive.pending : tab === 'done' ? drive.contacted : [...drive.pending, ...drive.contacted])
    .filter(d => !t || String(d.name).toLowerCase().includes(t) || String(d.mobile || '').includes(t) || String(d.area || '').toLowerCase().includes(t));

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pt-4 sm:px-6 sm:pt-6">
      <button onClick={() => setEventId(null)} className="mb-3 flex items-center gap-1 text-xs font-bold text-text-muted hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> All drives
      </button>

      <Card className="mb-3 p-4 sm:p-5">
        <div className="flex items-center gap-4">
          <Ring pct={pct} size={96} inner={74} label="contacted" />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-black leading-tight text-text-main">{typeEmoji(drive.ev.type)} {drive.ev.title}</h1>
            <p className="text-[11px] text-text-muted">{[fmtDay(drive.ev.date), drive.ev.time, drive.ev.venue].filter(Boolean).join(' · ')}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:bg-amber-950 dark:text-amber-300">⏳ {drive.pending.length} waiting</span>
              {Object.entries(drive.byOutcome).sort((a, b) => b[1] - a[1]).map(([o, n]) => (
                <span key={o} className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${TONE_CLS[outcomeTone(o)]}`}>{TONE_EMOJI[outcomeTone(o)]} {o} {n}</span>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <div className="sticky top-0 z-10 -mx-3 space-y-2.5 bg-bg-base/95 px-3 pb-3 pt-1 backdrop-blur sm:mx-0 sm:px-0">
        <Chips value={tab} onChange={setTab} items={[['waiting', '⏳ Waiting', drive.pending.length], ['done', '✅ Done', drive.contacted.length], ['all', 'All', drive.total]]} />
        {drive.total > 8 && <SearchBox value={q} onChange={setQ} placeholder="Search in this drive" />}
      </div>

      {!list.length ? (
        <Card className="p-10 text-center">
          <p className="text-3xl">{tab === 'waiting' && !t ? '🎉' : '🔍'}</p>
          <p className="mt-2 text-sm font-semibold text-text-muted">{tab === 'waiting' && !t ? 'Everyone has been contacted. Great seva!' : 'No one here.'}</p>
        </Card>
      ) : (
        <Card className="divide-y divide-border-light px-4">
          {list.map(d => <PersonCard key={d.id} d={d} f={drive.fmap[d.id]} drive={drive} onSave={save} />)}
        </Card>
      )}
      <p className="py-6 text-center text-[11px] text-text-muted">Tap an answer after each call — it saves straight away. Editing the event is in ⚙️ Advanced.</p>
    </div>
  );
}
