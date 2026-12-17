import React, { useEffect, useMemo, useState } from 'react';
import PageTitle from '../components/PageTitle';
import {
  Calendar, Plus, Trash2, Pencil, X, Check, Download, Users, Utensils,
  RefreshCw, CalendarPlus, Ban, Repeat, History, CalendarClock, StickyNote, Lightbulb, Cookie,
  UserPlus, Save, Images, CalendarDays, Hash, Info, XCircle, CalendarX,
} from 'lucide-react';
import { IconTile, SectionTitle, DateBox } from '../components/Kit';
import { balSabhaService } from '../services/balSabhaService';
import { dataService } from '../services/dataService';
import { alertError, confirmDialog } from '../utils/sweetAlert';
import { draftSabhaMsg, draftSnacksMsg, waLink, downloadInviteImage, downloadScheduleImage } from '../utils/balShare';
import { MessageCircle, Image as ImageIcon } from 'lucide-react';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDate(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso || '—';
  return `${WD[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MO[d.getMonth()]} ${d.getFullYear()}`;
}
const todayISO = () => new Date().toISOString().slice(0, 10);

export default function BalSabhaPlanPage({ user }) {
  const canEdit = user?.role === 'Admin' || user?.role === 'Sevak';
  const [, setTick] = useState(0);
  const [showPast, setShowPast] = useState(false);
  const [showCancelled, setShowCancelled] = useState(false);
  const [editing, setEditing] = useState(null); // plan id | 'new' | null
  const [form, setForm] = useState(null);
  const [showIdeas, setShowIdeas] = useState(false);
  const [newIdea, setNewIdea] = useState('');
  const [kkInput, setKkInput] = useState('');

  useEffect(() => {
    balSabhaService.init();
    const on = () => setTick(t => t + 1);
    window.addEventListener('ac-bal-changed', on);
    return () => window.removeEventListener('ac-bal-changed', on);
  }, []);

  const allPlans = balSabhaService.getPlans({ futureOnly: !showPast });
  // Cancelled weeks are hidden from the list by default (toggle to see them).
  const cancelledCount = allPlans.filter(p => p.status === 'cancelled').length;
  const plans = showCancelled ? allPlans : allPlans.filter(p => p.status !== 'cancelled');
  const ideas = balSabhaService.getIdeas();

  // Devotee names for the name pickers (karyakarta / snacks seva).
  const devoteeList = useMemo(() => { try { return dataService.getDevotees() || []; } catch { return []; } }, []);
  const nameOptions = useMemo(() => [...new Set(devoteeList.map(d => d.name).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [devoteeList]);
  // Resolve a free-text name to a mobile (exact, then first+last word match) so a
  // WhatsApp draft can reach them directly.
  const nameToMobile = useMemo(() => {
    const exact = new Map();
    devoteeList.forEach(d => { if (d.name && d.mobile) exact.set(String(d.name).trim().toLowerCase(), d.mobile); });
    return (name) => {
      const q = String(name || '').trim().toLowerCase(); if (!q) return '';
      if (exact.has(q)) return exact.get(q);
      const words = q.split(/\s+/).filter(Boolean);
      const hit = devoteeList.filter(d => d.mobile && d.name && words.every(w => String(d.name).toLowerCase().includes(w)));
      return hit.length === 1 ? hit[0].mobile : '';
    };
  }, [devoteeList]);

  const startNew = () => {
    setForm({ id: null, date: todayISO(), karyakartas: [], snacksSeva: '', foodItem: '', status: 'scheduled', notes: '' });
    setKkInput(''); setEditing('new');
  };
  const startEdit = (p) => {
    setForm({ id: p.id, date: p.date, karyakartas: [...(p.karyakartas || [])], snacksSeva: p.snacksSeva || '', foodItem: p.foodItem || '', status: p.status, notes: p.notes || '' });
    setKkInput(''); setEditing(p.id);
  };
  const cancelEdit = () => { setEditing(null); setForm(null); setKkInput(''); };

  const addKk = () => {
    const v = kkInput.trim(); if (!v) return;
    if (!form.karyakartas.includes(v)) setForm(f => ({ ...f, karyakartas: [...f.karyakartas, v] }));
    setKkInput('');
  };
  const removeKk = (name) => setForm(f => ({ ...f, karyakartas: f.karyakartas.filter(k => k !== name) }));

  const saveForm = () => {
    if (!form.date) { alertError('Date needed', 'Please pick a date for the Bal Sabha.'); return; }
    balSabhaService.savePlan(form);
    cancelEdit();
  };
  const toggleCancel = (p) => {
    balSabhaService.savePlan({ ...p, status: p.status === 'cancelled' ? 'scheduled' : 'cancelled' });
  };
  const del = async (p) => {
    if (await confirmDialog({ title: 'Delete this week?', text: `Remove the Bal Sabha plan for ${fmtDate(p.date)}?`, confirmText: 'Delete', danger: true })) balSabhaService.deletePlan(p.id);
  };
  const seed = () => { const n = balSabhaService.seedUpcoming({ weeks: 12, weekday: 0 }); if (!n) alertError('Nothing added', 'The next 12 Sundays are already in the list.'); };
  const repeat = async () => {
    const plans = balSabhaService.getPlans();
    if (!plans.length) { alertError('Nothing to repeat', 'Add a schedule first.'); return; }
    const ok = await confirmDialog({ title: 'Repeat the schedule?', text: `Clone all ${plans.length} week(s) onto the following weeks, continuing after ${plans[plans.length - 1].date}.`, confirmText: 'Repeat' });
    if (ok) balSabhaService.repeatSchedule();
  };

  const addIdea = () => { const r = balSabhaService.saveIdea(newIdea); if (r) setNewIdea(''); };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 py-6 sm:px-6 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle emoji="🧒" title="Bal Sabha Planning" sub={<>Weekly karyakarta &amp; snacks schedule.{!balSabhaService.isOnline() && ' · Offline — saved on this device.'}</>} />
        <div className="flex items-center gap-2">
          <button onClick={() => balSabhaService.downloadLog()} title="Download the activity log (.txt) for troubleshooting"
            className="flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-3 py-2 text-[11.5px] font-semibold text-text-muted active:scale-95">
            <Download className="h-3.5 w-3.5" /> Log
          </button>
          {canEdit && <button onClick={() => setShowIdeas(true)} className="flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-3 py-2 text-[11.5px] font-semibold text-text-muted active:scale-95"><Lightbulb className="h-3.5 w-3.5 text-amber-500" /> Snack ideas</button>}
        </div>
      </div>

      {/* Download the whole schedule as a 4K portrait image to share on WhatsApp. */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border-light bg-surface px-3 py-2.5">
        <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-text-muted"><IconTile icon={Images} tone="purple" size="xs" /> Schedule image (4K):</span>
        {[1, 2, 3].map(m => (
          <button key={m} onClick={() => downloadScheduleImage(balSabhaService.getPlans(), { months: m })}
            className="flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/5 px-3 py-1.5 text-[11.5px] font-semibold text-primary active:scale-95">
            <Download className="h-3 w-3" />{m} month{m > 1 ? 's' : ''}
          </button>
        ))}
      </div>

      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={startNew} className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12px] font-semibold text-white active:scale-95"><Plus className="h-3.5 w-3.5" /> Add a week</button>
          <button onClick={seed} className="flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-3 py-2 text-[12px] font-semibold text-text-muted active:scale-95"><CalendarPlus className="h-3.5 w-3.5" /> Add next 12 Sundays</button>
          <button onClick={repeat} className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-[12px] font-semibold text-primary active:scale-95"><Repeat className="h-3.5 w-3.5" /> Repeat schedule</button>
          <button onClick={() => setShowPast(v => !v)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold active:scale-95 ${showPast ? 'border-primary bg-primary/5 text-primary' : 'border-border-light bg-surface text-text-muted'}`}>
            {showPast ? <History className="h-3.5 w-3.5" /> : <CalendarClock className="h-3.5 w-3.5" />} {showPast ? 'Showing all' : 'Future only'}
          </button>
          {cancelledCount > 0 && (
            <button onClick={() => setShowCancelled(v => !v)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-semibold active:scale-95 ${showCancelled ? 'border-rose-400 bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-300' : 'border-border-light bg-surface text-text-muted'}`}>
              <Ban className="h-3.5 w-3.5" /> {showCancelled ? 'Hiding cancelled' : `Cancelled (${cancelledCount})`}
            </button>
          )}
        </div>
      )}

      {/* New / edit form */}
      {editing && form && (
        <PlanEditor form={form} setForm={setForm} nameOptions={nameOptions} ideas={ideas}
          kkInput={kkInput} setKkInput={setKkInput} addKk={addKk} removeKk={removeKk}
          onSave={saveForm} onCancel={cancelEdit} isNew={editing === 'new'} />
      )}

      {/* Plans list */}
      <div className="space-y-2.5">
        <SectionTitle icon={CalendarDays} tone="orange" title="Weekly schedule" sub={showPast ? 'All weeks' : 'Upcoming weeks'}
          right={<span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-text-muted"><Hash className="h-3 w-3" />{plans.length}</span>} />
        {plans.length === 0 && (
          <div className="rounded-xl border border-dashed border-border-light bg-surface p-8 text-center">
            <IconTile icon={Calendar} tone="orange" size="lg" className="mx-auto mb-2" />
            <p className="text-[13px] font-semibold text-text-main">No upcoming Bal Sabha yet</p>
            {canEdit && <p className="mt-1 flex items-center justify-center gap-1 text-[12px] text-text-muted"><CalendarPlus className="h-3.5 w-3.5 shrink-0" />Tap “Add next 12 Sundays”, then fill in the karyakarta and snacks.</p>}
          </div>
        )}
        {plans.map(p => {
          const cancelled = p.status === 'cancelled';
          return (
            <div key={p.id} className={`rounded-xl border bg-surface p-3.5 ${cancelled ? 'border-border-light opacity-70' : 'border-border-light'}`}>
              <div className="flex items-start justify-between gap-3">
                <DateBox date={p.date} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`flex items-center gap-1 text-[13px] font-semibold text-text-main ${cancelled ? 'line-through' : ''}`}><CalendarDays className="h-3.5 w-3.5 text-primary" />{fmtDate(p.date)}</span>
                    {cancelled && <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300"><CalendarX className="h-2.5 w-2.5" />Cancelled</span>}
                  </div>
                  {!cancelled && (
                    <div className="mt-2 space-y-1.5 text-[12.5px]">
                      <div className="flex items-start gap-2"><IconTile icon={Users} tone="blue" size="xs" /><span className="text-text-main font-medium">{(p.karyakartas || []).length ? p.karyakartas.join(', ') : <span className="text-text-muted font-normal">— no karyakarta set —</span>}</span></div>
                      <div className="flex items-start gap-2"><IconTile icon={Utensils} tone="amber" size="xs" /><span className="text-text-main">{p.snacksSeva ? <b className="font-semibold">{p.snacksSeva}</b> : <span className="text-text-muted">— snacks seva —</span>}{p.foodItem ? <span className="inline-flex items-center gap-0.5 text-text-muted"> · <Cookie className="h-3 w-3" />{p.foodItem}</span> : ''}</span></div>
                      {p.notes ? <div className="flex items-start gap-2 text-[11.5px] text-text-muted"><IconTile icon={StickyNote} tone="slate" size="xs" /><span>{p.notes}</span></div> : null}
                    </div>
                  )}
                </div>
                {canEdit && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button onClick={() => startEdit(p)} title="Edit" className="grid h-8 w-8 place-items-center rounded-lg text-text-muted hover:bg-bg-base"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => toggleCancel(p)} title={cancelled ? 'Un-cancel' : 'Cancel this week'} className="grid h-8 w-8 place-items-center rounded-lg text-text-muted hover:bg-bg-base">{cancelled ? <RefreshCw className="h-4 w-4" /> : <Ban className="h-4 w-4" />}</button>
                    <button onClick={() => del(p)} title="Delete" className="grid h-8 w-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"><Trash2 className="h-4 w-4" /></button>
                  </div>
                )}
              </div>
              {canEdit && !cancelled && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-border-light pt-3">
                  {(p.karyakartas || []).length > 0 && (
                    <a href={waLink(nameToMobile(p.karyakartas[0]), draftSabhaMsg(p))} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 rounded-lg border border-emerald-500 px-3 py-1.5 text-[11.5px] font-semibold text-emerald-600 active:scale-95 dark:text-emerald-300"><MessageCircle className="h-3.5 w-3.5" /> Msg Karyakarta</a>
                  )}
                  {p.snacksSeva && (
                    <a href={waLink(nameToMobile(p.snacksSeva), draftSnacksMsg(p))} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 rounded-lg border border-amber-500 px-3 py-1.5 text-[11.5px] font-semibold text-amber-600 active:scale-95 dark:text-amber-300"><MessageCircle className="h-3.5 w-3.5" /> Msg Snacks</a>
                  )}
                  <button onClick={() => downloadInviteImage(p)}
                    className="flex items-center gap-1.5 rounded-lg border border-border-light px-3 py-1.5 text-[11.5px] font-semibold text-text-muted active:scale-95"><ImageIcon className="h-3.5 w-3.5" /> Invite image</button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Snack ideas modal */}
      {showIdeas && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={() => setShowIdeas(false)}>
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-xl bg-surface shadow-2xl max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border-light p-4">
              <SectionTitle icon={Lightbulb} tone="amber" title="Snack ideas" sub="Quick picks for food items" />
              <button onClick={() => setShowIdeas(false)} className="text-text-muted hover:text-text-main"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto">
              <div className="flex items-center gap-2">
                <Cookie className="h-4 w-4 shrink-0 text-amber-500" />
                <input value={newIdea} onChange={e => setNewIdea(e.target.value)} onKeyDown={e => e.key === 'Enter' && addIdea()}
                  placeholder="Add an idea (e.g. Aam Panna)" className="flex-1 rounded-xl border border-border-light bg-surface px-3 py-2 text-[13px] text-text-main outline-none focus:border-primary" />
                <button onClick={addIdea} className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-[12px] font-semibold text-white active:scale-95"><Plus className="h-3.5 w-3.5" />Add</button>
              </div>
              {ideas.length === 0 ? <p className="flex items-center justify-center gap-1 text-[12.5px] text-text-muted text-center py-6"><Lightbulb className="h-3.5 w-3.5" />No ideas yet — add some above.</p> : (
                <div className="flex flex-wrap gap-2">
                  {ideas.map(i => (
                    <span key={i.id} className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[12px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      <Cookie className="h-3 w-3" />{i.label}
                      <button onClick={() => balSabhaService.deleteIdea(i.id)} className="text-amber-500 hover:text-rose-500"><X className="h-3.5 w-3.5" /></button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Combobox: click to pick a registered devotee from the dropdown, OR type any
// name (Enter / blur keeps the typed value). Used for Karyakarta & Snacks Seva.
function NameCombo({ inputValue, setInputValue, onSelect, options, placeholder }) {
  const [open, setOpen] = useState(false);
  const q = String(inputValue || '').toLowerCase().trim();
  const matches = (q ? options.filter(n => n.toLowerCase().includes(q)) : options).slice(0, 12);
  return (
    <div className="relative flex-1">
      <input value={inputValue}
        onChange={e => { setInputValue(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onSelect(inputValue); setOpen(false); } }}
        placeholder={placeholder}
        className="w-full rounded-xl border border-border-light bg-surface px-3 py-2 text-[13px] text-text-main outline-none focus:border-primary" />
      {open && matches.length > 0 && (
        <div className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-border-light bg-surface shadow-lg">
          {matches.map(n => (
            <button key={n} type="button" onMouseDown={e => e.preventDefault()} onClick={() => { onSelect(n); setOpen(false); }}
              className="flex w-full items-center gap-1.5 truncate px-3 py-2 text-left text-[12.5px] text-text-main hover:bg-bg-base"><Users className="h-3 w-3 shrink-0 text-text-muted" />{n}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function PlanEditor({ form, setForm, nameOptions, ideas, kkInput, setKkInput, addKk, removeKk, onSave, onCancel, isNew }) {
  const set = (patch) => setForm(f => ({ ...f, ...patch }));
  return (
    <div className="rounded-xl border border-primary/40 bg-surface p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <SectionTitle icon={isNew ? CalendarPlus : Pencil} tone="orange" title={isNew ? 'Add a week' : 'Edit week'} />
        <button onClick={onCancel} className="text-text-muted hover:text-text-main"><X className="h-5 w-5" /></button>
      </div>

      <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" />Date</span>
        <input type="date" value={form.date} onChange={e => set({ date: e.target.value })}
          className="mt-1 w-full rounded-xl border border-border-light bg-surface px-3 py-2 text-[13px] font-medium text-text-main outline-none focus:border-primary" />
      </label>

      <div>
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />Sabha Karyakarta</span></label>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {form.karyakartas.map(n => (
            <span key={n} className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[12px] font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-200"><Users className="h-3 w-3" />{n}
              <button onClick={() => removeKk(n)} className="text-blue-400 hover:text-rose-500"><X className="h-3.5 w-3.5" /></button></span>
          ))}
        </div>
        <div className="mt-1.5 flex gap-2">
          <NameCombo inputValue={kkInput} setInputValue={setKkInput} options={nameOptions}
            placeholder="Pick a devotee or type any name…" onSelect={(n) => { if (n && n.trim()) { if (!form.karyakartas.includes(n.trim())) setForm(f => ({ ...f, karyakartas: [...f.karyakartas, n.trim()] })); setKkInput(''); } }} />
          <button onClick={addKk} className="flex shrink-0 items-center gap-1 rounded-lg border border-border-light px-3 py-2 text-[12px] font-semibold text-text-muted active:scale-95"><UserPlus className="h-3.5 w-3.5" />Add</button>
        </div>
        <p className="mt-1 flex items-start gap-1 text-[11px] text-text-muted"><Info className="mt-0.5 h-3 w-3 shrink-0" />Pick from the list (registered devotees) or type any name — add more than one.</p>
      </div>

      <div>
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><Utensils className="h-3 w-3" />Snacks Seva (who brings)</span></label>
        <div className="mt-1">
          <NameCombo inputValue={form.snacksSeva} setInputValue={(v) => set({ snacksSeva: v })} options={nameOptions}
            placeholder="Pick a devotee or type any name…" onSelect={(n) => set({ snacksSeva: n })} />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><Cookie className="h-3 w-3" />Food Item</span></label>
        <input value={form.foodItem} onChange={e => set({ foodItem: e.target.value })}
          placeholder="e.g. Bhel" className="mt-1 w-full rounded-xl border border-border-light bg-surface px-3 py-2 text-[13px] text-text-main outline-none focus:border-primary" />
        {ideas.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ideas.map(i => <button key={i.id} onClick={() => set({ foodItem: i.label })} className="flex items-center gap-0.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 active:scale-95 dark:bg-amber-950 dark:text-amber-200"><Cookie className="h-2.5 w-2.5" />{i.label}</button>)}
          </div>
        )}
      </div>

      <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><StickyNote className="h-3 w-3" />Notes</span>
        <textarea value={form.notes} onChange={e => set({ notes: e.target.value })} rows={2}
          className="mt-1 w-full rounded-xl border border-border-light bg-surface px-3 py-2 text-[13px] text-text-main outline-none focus:border-primary" />
      </label>

      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-[12.5px] font-medium text-text-main">
          <input type="checkbox" checked={form.status === 'cancelled'} onChange={e => set({ status: e.target.checked ? 'cancelled' : 'scheduled' })} />
          <Ban className="h-3.5 w-3.5 text-rose-500" />Mark as cancelled
        </label>
      </div>

      <div className="flex gap-2 pt-1">
        <button onClick={onSave} className="flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-[12px] font-semibold text-white active:scale-95"><Save className="h-3.5 w-3.5" /> Save</button>
        <button onClick={onCancel} className="flex items-center gap-1.5 rounded-lg border border-border-light px-4 py-2 text-[12px] font-semibold text-text-muted active:scale-95"><X className="h-3.5 w-3.5" />Cancel</button>
      </div>
    </div>
  );
}
