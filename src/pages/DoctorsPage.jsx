import React, { useEffect, useMemo, useState } from 'react';
import PageTitle from '../components/PageTitle';
import {
  Stethoscope, Search, Phone, MessageCircle, Navigation, Star, Plus, Pencil,
  Trash2, X, Check, MapPin, Siren, Share2, Ambulance, ShieldAlert, Flame, PhoneCall,
  RefreshCw, Filter, Building2, Users, UserCheck, StickyNote, Link2, Hospital, FilterX,
  CircleAlert, Save,
} from 'lucide-react';
import { IconTile, SectionTitle, ActionPill } from '../components/Kit';
import { doctorService } from '../services/doctorService';
import { alertError, confirmDialog, alertSuccess } from '../utils/sweetAlert';

// India emergency numbers — one tap to dial, shown at the very top.
const EMERGENCY = [
  { label: 'Emergency (All)', num: '112', tone: 'bg-rose-600', icon: Siren },
  { label: 'Ambulance', num: '108', tone: 'bg-red-500', icon: Ambulance },
  { label: 'Police', num: '100', tone: 'bg-blue-600', icon: ShieldAlert },
  { label: 'Fire', num: '101', tone: 'bg-orange-500', icon: Flame },
];

const digits = (m) => String(m || '').replace(/[^\d+]/g, '');
const telHref = (m) => `tel:${digits(m)}`;
const waHref = (m) => { const d = String(m || '').replace(/\D/g, ''); const to = d.length === 10 ? '91' + d : d; return `https://wa.me/${to}`; };
const mapsHref = (d) => d.mapsUrl ? d.mapsUrl : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([d.address, d.area, 'Surat'].filter(Boolean).join(', '))}`;

export default function DoctorsPage({ user }) {
  const isStaff = user?.role === 'Admin' || user?.role === 'Sevak';
  // In LIVE mode the Google Sheet is the source of truth — in-app editing is off
  // (edit the sheet instead). Managed mode allows in-app add/edit/delete.
  const live = doctorService.isLive();
  const canEdit = isStaff && !live;
  const [, setTick] = useState(0);
  const [q, setQ] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [area, setArea] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [editing, setEditing] = useState(null); // id | 'new' | null
  const [form, setForm] = useState(null);

  useEffect(() => {
    doctorService.init();
    const on = () => setTick(t => t + 1);
    window.addEventListener('ac-doctors-changed', on);
    return () => window.removeEventListener('ac-doctors-changed', on);
  }, []);

  const all = doctorService.getDoctors();
  const specialties = doctorService.specialties();
  const areas = doctorService.areas();

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter(d => {
      if (favOnly && !doctorService.isFav(d.id)) return false;
      if (specialty && String(d.specialty || '') !== specialty) return false;
      if (area && String(d.area || '') !== area) return false;
      if (needle) {
        const hay = [d.name, d.specialty, d.area, d.address, d.reference, (d.mobiles || []).join(' ')].join(' ').toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    }).sort((a, b) => {
      // Favourites first, then featured, then name.
      const fa = doctorService.isFav(a.id), fb = doctorService.isFav(b.id);
      if (fa !== fb) return fa ? -1 : 1;
      if (!!a.featured !== !!b.featured) return a.featured ? -1 : 1;
      return String(a.name).localeCompare(String(b.name));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, q, specialty, area, favOnly]);

  const startNew = () => { setForm({ id: null, name: '', specialty: '', address: '', mobiles: [''], reference: '', area: '', mapsUrl: '', notes: '', featured: false }); setEditing('new'); };
  const startEdit = (d) => { setForm({ ...d, mobiles: (d.mobiles || []).length ? [...d.mobiles] : [''] }); setEditing(d.id); };
  const cancel = () => { setEditing(null); setForm(null); };
  const save = async () => {
    if (!form.name.trim()) { alertError('Name needed', 'Please enter the doctor / clinic name.'); return; }
    await doctorService.saveDoctor({ ...form, mobiles: (form.mobiles || []).map(m => m.trim()).filter(Boolean) });
    cancel();
  };
  const del = async (d) => { if (await confirmDialog({ title: 'Delete doctor?', text: `Remove ${d.name}?`, confirmText: 'Delete', danger: true })) await doctorService.deleteDoctor(d.id); };

  const share = async (d) => {
    const text = `🩺 ${d.name}${d.specialty ? `\n${d.specialty}` : ''}${(d.mobiles || []).length ? `\n📞 ${d.mobiles.join(', ')}` : ''}${d.address ? `\n📍 ${d.address}${d.area ? ', ' + d.area : ''}` : ''}\n\nvia Akshar Connect`;
    try {
      if (navigator.share) await navigator.share({ title: d.name, text });
      else { await navigator.clipboard.writeText(text); alertSuccess('Copied', 'Doctor details copied — paste into WhatsApp.'); }
    } catch { /* cancelled */ }
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 py-6 sm:px-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <PageTitle emoji="🩺" title="Doctor Directory" sub={<>Trusted doctors — one tap to call or navigate.{!doctorService.isOnline() && ' · Offline — showing saved list.'}</>} />
        {canEdit && <button onClick={startNew} className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12px] font-semibold text-white active:scale-95"><Plus className="h-3.5 w-3.5" /> Add</button>}
      </div>

      {isStaff && live && (
        <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[12px] font-medium text-sky-800 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200">
          <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>Live from the <b>HariPrabodham Doctors</b> Google Sheet — edit doctors there and they update here automatically.</span>
        </div>
      )}

      {/* Emergency quick-dial */}
      <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 dark:border-rose-900 dark:bg-rose-950/30">
        <SectionTitle icon={Siren} tone="red" title="Emergency" sub="Tap to dial" className="mb-2" right={<PhoneCall className="h-3.5 w-3.5 text-rose-500" />} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {EMERGENCY.map(e => (
            <a key={e.num} href={telHref(e.num)} className={`flex flex-col items-center justify-center rounded-xl ${e.tone} px-2 py-2.5 text-white active:scale-95`}>
              <span className="flex items-center gap-1 text-lg font-semibold leading-none"><e.icon className="h-4 w-4" />{e.num}</span>
              <span className="mt-0.5 flex items-center gap-0.5 text-[10px] font-semibold opacity-90"><Phone className="h-2.5 w-2.5" />{e.label}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Search + filters */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-muted" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search doctor, specialty, area…"
            className="w-full rounded-xl border border-border-light bg-surface pl-10 pr-10 py-2.5 text-[13px] font-medium text-text-main outline-none focus:border-primary" />
          {q && <button onClick={() => setQ('')} className="absolute right-2.5 top-2 grid h-7 w-7 place-items-center rounded-full text-text-muted hover:bg-bg-base"><X className="h-4 w-4" /></button>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-3.5 w-3.5 shrink-0 text-text-muted" />
          <button onClick={() => setFavOnly(v => !v)} className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold active:scale-95 ${favOnly ? 'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-200' : 'border-border-light bg-surface text-text-muted'}`}><Star className={`h-3.5 w-3.5 ${favOnly ? 'fill-amber-400' : ''}`} /> Favourites</button>
          {specialties.length > 0 && (
            <select value={specialty} onChange={e => setSpecialty(e.target.value)} className={`min-w-0 max-w-full flex-1 truncate rounded-full border px-3 py-1.5 text-[11px] font-semibold outline-none ${specialty ? 'border-primary bg-primary/5 text-primary' : 'border-border-light bg-surface text-text-muted'}`}>
              <option value="">🩺 All specialties</option>
              {specialties.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          {areas.length > 0 && (
            <select value={area} onChange={e => setArea(e.target.value)} className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold outline-none ${area ? 'border-primary bg-primary/5 text-primary' : 'border-border-light bg-surface text-text-muted'}`}>
              <option value="">📍 All areas</option>
              {areas.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          )}
          {(specialty || area || favOnly || q) && <button onClick={() => { setSpecialty(''); setArea(''); setFavOnly(false); setQ(''); }} className="flex items-center gap-1 text-[11px] font-semibold text-text-muted underline"><FilterX className="h-3.5 w-3.5" />Clear</button>}
        </div>
      </div>

      {editing && form && (
        <DoctorEditor form={form} setForm={setForm} areas={areas} specialties={specialties} onSave={save} onCancel={cancel} isNew={editing === 'new'} />
      )}

      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-text-muted"><Users className="h-3.5 w-3.5" />{list.length} doctor{list.length === 1 ? '' : 's'}</p>

      <div className="space-y-2.5">
        {list.length === 0 && (
          <div className="rounded-xl border border-dashed border-border-light bg-surface p-8 text-center">
            <IconTile icon={Stethoscope} tone="teal" size="lg" className="mx-auto mb-2" />
            <p className="flex items-center justify-center gap-1 text-[13px] font-semibold text-text-main"><CircleAlert className="h-3.5 w-3.5 text-text-muted" />No doctors{all.length ? ' match your filter' : ' yet'}</p>
            {canEdit && !all.length && <p className="mt-1 flex items-center justify-center gap-1 text-[12px] text-text-muted"><Plus className="h-3.5 w-3.5" />Tap “Add” to add a doctor.</p>}
          </div>
        )}
        {list.map(d => {
          const fav = doctorService.isFav(d.id);
          return (
            <div key={d.id} className="rounded-xl border border-border-light bg-surface p-3.5">
              <div className="flex items-start justify-between gap-2">
                <IconTile icon={d.specialty ? Stethoscope : Hospital} tone={d.featured ? 'amber' : 'teal'} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[13.5px] font-semibold text-text-main break-words">{d.name}</h3>
                    {d.featured && <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />}
                  </div>
                  {d.specialty && <p className="mt-0.5 flex items-center gap-1 text-[12px] font-semibold text-primary"><Stethoscope className="h-3.5 w-3.5 shrink-0" />{d.specialty}</p>}
                  {(d.address || d.area) && <p className="mt-1 flex items-start gap-1.5 text-[11.5px] text-text-muted"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{[d.address, d.area].filter(Boolean).join(', ')}</span></p>}
                  {d.reference && <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-text-muted"><UserCheck className="h-3.5 w-3.5 shrink-0" />Ref: {d.reference}</p>}
                  {d.notes && <p className="mt-1 flex items-start gap-1.5 text-[11.5px] text-text-muted"><StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{d.notes}</span></p>}
                </div>
                <button onClick={() => doctorService.toggleFav(d.id)} title="Favourite" className="shrink-0 grid h-8 w-8 place-items-center rounded-lg hover:bg-bg-base">
                  <Star className={`h-5 w-5 ${fav ? 'fill-amber-400 text-amber-400' : 'text-text-muted'}`} />
                </button>
              </div>

              {/* Action row */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border-light pt-2.5">
                {(d.mobiles || []).map((m, i) => (
                  <ActionPill key={i} tone="green" icon={Phone} href={telHref(m)} className="py-1.5">{m}</ActionPill>
                ))}
                {(d.mobiles || [])[0] && <ActionPill tone="teal" icon={MessageCircle} href={waHref(d.mobiles[0])} target="_blank" className="py-1.5">WhatsApp</ActionPill>}
                {(d.address || d.area || d.mapsUrl) && <ActionPill tone="blue" icon={Navigation} href={mapsHref(d)} target="_blank" className="py-1.5">Map</ActionPill>}
                <ActionPill tone="slate" icon={Share2} onClick={() => share(d)} className="py-1.5">Share</ActionPill>
                {canEdit && <ActionPill tone="purple" icon={Pencil} onClick={() => startEdit(d)} className="py-1.5">Edit</ActionPill>}
                {canEdit && <ActionPill tone="red" icon={Trash2} onClick={() => del(d)} className="py-1.5">Delete</ActionPill>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DoctorEditor({ form, setForm, areas, specialties, onSave, onCancel, isNew }) {
  const set = (patch) => setForm(f => ({ ...f, ...patch }));
  const setMobile = (i, v) => setForm(f => { const m = [...f.mobiles]; m[i] = v; return { ...f, mobiles: m }; });
  const addMobile = () => setForm(f => ({ ...f, mobiles: [...f.mobiles, ''] }));
  const rmMobile = (i) => setForm(f => ({ ...f, mobiles: f.mobiles.filter((_, j) => j !== i) }));
  const inputCls = 'mt-1 w-full rounded-xl border border-border-light bg-surface px-3 py-2 text-sm text-text-main outline-none focus:border-primary';
  return (
    <div className="rounded-xl border border-primary/40 bg-surface p-4 shadow-sm space-y-3">
      <datalist id="doc-spec">{specialties.map(s => <option key={s} value={s} />)}</datalist>
      <datalist id="doc-area">{areas.map(a => <option key={a} value={a} />)}</datalist>
      <div className="flex items-center justify-between">
        <SectionTitle icon={isNew ? Plus : Pencil} tone="teal" title={isNew ? 'Add doctor' : 'Edit doctor'} />
        <button onClick={onCancel} className="text-text-muted hover:text-text-main"><X className="h-5 w-5" /></button>
      </div>
      <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" />Name / Clinic</span>
        <input value={form.name} onChange={e => set({ name: e.target.value })} className={inputCls} /></label>
      <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><Stethoscope className="h-3 w-3" />Specialty</span>
        <input list="doc-spec" value={form.specialty} onChange={e => set({ specialty: e.target.value })} placeholder="e.g. Child Specialist" className={inputCls} /></label>
      <div>
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />Mobile number(s)</span></label>
        {form.mobiles.map((m, i) => (
          <div key={i} className="mt-1 flex gap-2">
            <input value={m} onChange={e => setMobile(i, e.target.value)} placeholder="Phone" className="flex-1 rounded-xl border border-border-light bg-surface px-3 py-2 text-sm text-text-main outline-none focus:border-primary" />
            <button onClick={() => rmMobile(i)} className="grid w-10 place-items-center rounded-xl border border-border-light text-rose-500"><X className="h-4 w-4" /></button>
          </div>
        ))}
        <button onClick={addMobile} className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-primary"><Plus className="h-3.5 w-3.5" />Add another number</button>
      </div>
      <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />Address</span>
        <textarea value={form.address} onChange={e => set({ address: e.target.value })} rows={2} className={inputCls} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />Area</span>
          <input list="doc-area" value={form.area} onChange={e => set({ area: e.target.value })} className={inputCls} /></label>
        <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><UserCheck className="h-3 w-3" />Reference</span>
          <input value={form.reference} onChange={e => set({ reference: e.target.value })} className={inputCls} /></label>
      </div>
      <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><Link2 className="h-3 w-3" />Google Maps link (optional)</span>
        <input value={form.mapsUrl} onChange={e => set({ mapsUrl: e.target.value })} placeholder="https://maps.app.goo.gl/…" className={inputCls} /></label>
      <label className="block text-[11px] font-semibold uppercase tracking-wide text-text-muted"><span className="inline-flex items-center gap-1"><StickyNote className="h-3 w-3" />Notes</span>
        <input value={form.notes} onChange={e => set({ notes: e.target.value })} className={inputCls} /></label>
      <label className="flex items-center gap-2 text-[12px] font-medium text-text-main">
        <input type="checkbox" checked={!!form.featured} onChange={e => set({ featured: e.target.checked })} /><Star className="h-3.5 w-3.5 text-amber-500" /> Mark as featured (show at top)
      </label>
      <div className="flex gap-2 pt-1">
        <button onClick={onSave} className="flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-[12px] font-semibold text-white active:scale-95"><Save className="h-3.5 w-3.5" /> Save</button>
        <button onClick={onCancel} className="flex items-center gap-1.5 rounded-lg border border-border-light px-4 py-2 text-[12px] font-semibold text-text-muted active:scale-95"><X className="h-3.5 w-3.5" />Cancel</button>
      </div>
    </div>
  );
}
