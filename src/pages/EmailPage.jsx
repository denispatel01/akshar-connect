import React, { useEffect, useMemo, useState } from 'react';
import { shortName } from '../utils/names';
import PageTitle from '../components/PageTitle';
import {
  Mail, Send, Search, X, Users, History, Check, ShieldAlert,
  Sparkles, Eye, EyeOff, Loader2, AlertTriangle, UserPlus, FileText, Pencil, Trash2, Plus,
  MapPin, Tag, User, AtSign, Type, AlignLeft, Lightbulb, Info, CalendarClock, Target, XCircle,
  CheckCircle2, Filter, UserCheck, Inbox, Save, Mails, LayoutTemplate,
} from 'lucide-react';
import { SectionTitle, IconTile, ListCard, TONES } from '../components/Kit';
import { dataService } from '../services/dataService';
import { YUVAK_TYPES, GENDERS } from '../services/devoteeSchema';
import { devoteeMatches } from '../utils/search';
import { alertError } from '../utils/sweetAlert';
import { useReachFilter, ReachabilityPills } from '../context/ReachabilityFilter';
import Swal from 'sweetalert2';

const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());
const fmtDateTime = (s) => { try { return new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return s; } };

// Built-in fallback templates (used offline / before the backend responds).
// Editable copies live in the backend and are managed in the Templates tab.
const DEFAULT_TEMPLATES = [
  {
    name: 'Sabha Invitation',
    subject: 'You are invited to this week\'s Sabha 🙏',
    body: `Jai Swaminarayan {firstName},\n\nWe warmly invite you to our weekly Sabha this Sunday at the Mandal. Your presence adds to the divine atmosphere.\n\n🕉️ Day: Sunday\n🕒 Time: 5:00 PM\n📍 Venue: Swaminarayan Mandal, Adajan\n\nPlease do join us with your family.\n\nJai Swaminarayan 🙏`,
  },
  {
    name: 'Festival Greeting',
    subject: 'Festival greetings from Akshar Connect ✨',
    body: `Jai Swaminarayan {firstName},\n\nMay this festival fill your home with Maharaj and Swami's blessings, happiness and good health.\n\nWarm wishes to you and your family. 🪔\n\nJai Swaminarayan 🙏`,
  },
  {
    name: 'Seva Reminder',
    subject: 'A gentle reminder for upcoming Seva',
    body: `Jai Swaminarayan {firstName},\n\nThis is a gentle reminder about the upcoming seva. Your support means a lot to the Mandal parivar.\n\nPlease reach out if you can help.\n\nJai Swaminarayan 🙏`,
  },
  {
    name: 'Thank You',
    subject: 'Thank you for your seva 🙏',
    body: `Jai Swaminarayan {firstName},\n\nThank you for your wonderful seva and dedication. Maharaj and Swami are surely pleased with your efforts.\n\nWith gratitude,\nAkshar Connect`,
  },
  {
    name: 'General Notice',
    subject: 'An update from the Mandal',
    body: `Jai Swaminarayan {firstName},\n\n[Write your update here.]\n\nJai Swaminarayan 🙏`,
  },
];

export default function EmailPage({ user }) {
  const isStaff = user?.role === 'Admin' || user?.role === 'Sevak';
  const isAdmin = user?.role === 'Admin';
  const { sel: reachSel, passesReach } = useReachFilter();
  const [tab, setTab] = useState('compose');
  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);

  const devotees = useMemo(() => dataService.getDevotees() || [], []);
  const withEmail = useMemo(() => devotees.filter((d) => validEmail(d.email)), [devotees]);
  // Area filter options come from the live Areas sheet (ordered by number), plus any
  // area actually present on a devotee record that isn't in the sheet — so the filter
  // never hides a real area. (The old hardcoded AREAS list only had 8.)
  const areaOptions = useMemo(() => {
    const master = (dataService.getAreas() || [])
      .filter((a) => a && a.name)
      .sort((a, b) => ((parseInt(a.number, 10) || 1e9) - (parseInt(b.number, 10) || 1e9)) || String(a.name).localeCompare(String(b.name)))
      .map((a) => String(a.name).trim());
    const seen = new Set(master.map((n) => n.toLowerCase()));
    const extra = [...new Set(devotees.map((d) => String(d.area || '').trim()).filter(Boolean))]
      .filter((n) => !seen.has(n.toLowerCase())).sort((a, b) => a.localeCompare(b));
    return [...master, ...extra];
  }, [devotees]);

  const [recipients, setRecipients] = useState([]); // { id?, name, email }
  const emailSet = useMemo(() => new Set(recipients.map((r) => r.email.toLowerCase())), [recipients]);

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [quota, setQuota] = useState(null);

  // Filters
  const [fArea, setFArea] = useState('');
  const [fYuvak, setFYuvak] = useState('');
  const [fGender, setFGender] = useState('');
  const [search, setSearch] = useState('');

  // History
  const [campaigns, setCampaigns] = useState([]);
  const [loadingHist, setLoadingHist] = useState(false);

  // Template editing
  const [editing, setEditing] = useState(null); // { id, name, subject, body } | null
  const [tplSaving, setTplSaving] = useState(false);

  const saveTpl = async () => {
    if (!editing?.name?.trim()) { alertError('Name needed', 'Give the template a name.'); return; }
    setTplSaving(true);
    try {
      await dataService.saveEmailTemplate({ id: editing.id || '', name: editing.name.trim(), subject: editing.subject || '', body: editing.body || '' });
      await loadTemplates();
      setEditing(null);
    } catch (e) { alertError('Could not save', e.message); }
    finally { setTplSaving(false); }
  };
  const deleteTpl = async (t) => {
    const res = await Swal.fire({
      icon: 'warning', title: 'Delete this template?', text: t.name,
      showCancelButton: true, confirmButtonText: 'Delete', confirmButtonColor: '#dc2626', cancelButtonText: 'Cancel',
      customClass: { popup: 'rounded-xl font-sans', confirmButton: 'rounded-xl px-6 py-2.5 font-bold', cancelButton: 'rounded-xl px-6 py-2.5 font-bold' },
    });
    if (!res.isConfirmed) return;
    try { await dataService.deleteEmailTemplate(t.id); await loadTemplates(); }
    catch (e) { alertError('Could not delete', e.message); }
  };

  const loadTemplates = () => dataService.getEmailTemplates().then((t) => { if (t && t.length) setTemplates(t); });
  useEffect(() => { dataService.getEmailQuota().then(setQuota); loadTemplates(); }, []);
  useEffect(() => {
    if (tab !== 'history') return;
    setLoadingHist(true);
    dataService.getEmailCampaigns().then((c) => setCampaigns(c || [])).finally(() => setLoadingHist(false));
  }, [tab]);

  const addRecipients = (list) => {
    setRecipients((prev) => {
      const seen = new Set(prev.map((r) => r.email.toLowerCase()));
      const next = [...prev];
      list.forEach((d) => {
        const email = String(d.email || '').trim();
        if (validEmail(email) && !seen.has(email.toLowerCase())) {
          seen.add(email.toLowerCase());
          next.push({ id: d.id, name: d.name || '', email });
        }
      });
      return next;
    });
  };
  const removeRecipient = (email) => setRecipients((prev) => prev.filter((r) => r.email.toLowerCase() !== email.toLowerCase()));

  // Matching devotees for the current filters.
  const matching = useMemo(() => {
    return withEmail.filter((d) =>
      passesReach(d) &&
      (!fArea || d.area === fArea) &&
      (!fYuvak || d.yuvakType === fYuvak) &&
      (!fGender || d.gender === fGender)
    );
  }, [withEmail, fArea, fYuvak, fGender, reachSel]);

  const matchingNew = matching.filter((d) => !emailSet.has(String(d.email).toLowerCase())).length;

  const searchResults = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return [];
    return withEmail
      .filter((d) => passesReach(d))
      .filter((d) => !emailSet.has(String(d.email).toLowerCase()))
      .filter((d) => devoteeMatches(d, search) || String(d.email).toLowerCase().includes(s))
      .slice(0, 8);
  }, [search, withEmail, emailSet, reachSel]);

  const applyTemplate = (t) => { setSubject(t.subject); setBody(t.body); };

  const previewFor = recipients[0] || { name: 'Devotee Name', email: '' };
  const personalize = (s) => String(s || '')
    .replace(/\{\s*name\s*\}/gi, previewFor.name || '')
    .replace(/\{\s*firstName\s*\}/gi, (previewFor.name || '').split(/\s+/)[0] || previewFor.name || '');

  const send = async () => {
    if (!subject.trim() || !body.trim()) { alertError('Almost there', 'Add a subject and a message.'); return; }
    if (!recipients.length) { alertError('No recipients', 'Add at least one recipient with an email address.'); return; }
    const res = await Swal.fire({
      icon: 'question',
      title: `Send to ${recipients.length} recipient${recipients.length === 1 ? '' : 's'}?`,
      html: `<div style="text-align:left;font-size:14px">
        <b>Subject:</b> ${subject.replace(/</g, '&lt;')}<br>
        <b>From:</b> Akshar Connect &lt;aksharconnect01@gmail.com&gt;<br>
        <span style="color:#6b7280">Each person gets their own email${/\{\s*(first)?name\s*\}/i.test(subject + body) ? ', personalized by name' : ''}.</span>
      </div>`,
      showCancelButton: true, confirmButtonText: 'Send now', confirmButtonColor: '#E56F18', cancelButtonText: 'Cancel',
      customClass: { popup: 'rounded-xl font-sans', confirmButton: 'rounded-xl px-6 py-2.5 font-bold', cancelButton: 'rounded-xl px-6 py-2.5 font-bold' },
    });
    if (!res.isConfirmed) return;
    setSending(true);
    try {
      const r = await dataService.sendEmail({
        subject: subject.trim(), body: body.trim(), recipients,
        audience: [fArea, fYuvak, fGender].filter(Boolean).join(' · ') || 'Custom',
        createdBy: user?.name || '',
      });
      setQuota(r.quotaLeft);
      await Swal.fire({
        icon: 'success', title: 'Sent!',
        html: `Delivered to <b>${r.sent}</b> recipient${r.sent === 1 ? '' : 's'}.${r.failed ? `<br>${r.failed} failed.` : ''}${r.skipped ? `<br>${r.skipped} skipped (no/duplicate email or over daily limit).` : ''}`,
        confirmButtonColor: '#E56F18',
        customClass: { popup: 'rounded-xl font-sans', confirmButton: 'rounded-xl px-6 py-2.5 font-bold' },
      });
      setSubject(''); setBody(''); setRecipients([]);
    } catch (e) {
      alertError('Could not send', e.message);
    } finally { setSending(false); }
  };

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <IconTile icon={ShieldAlert} tone="red" size="lg" className="mx-auto" />
        <h2 className="mt-3 text-[15px] font-semibold text-text-main">Staff only</h2>
        <p className="mt-1 text-[12px] text-text-muted">Email tools are available to Admins and Sevaks.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-6">
      {/* Header */}
      <PageTitle emoji="✉️" title="Email" sub={<>From Akshar Connect &lt;aksharconnect01@gmail.com&gt;{quota != null ? ` · ${quota} left today` : ''}</>} />

      {/* Tabs */}
      <div className="mt-4 flex gap-1 rounded-lg border border-border-light bg-bg-base p-0.5">
        {[{ id: 'compose', label: 'Compose', icon: Send }, { id: 'history', label: 'History', icon: History }, ...(isAdmin ? [{ id: 'templates', label: 'Templates', icon: FileText }] : [])].map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${tab === id ? 'bg-surface text-primary shadow-sm' : 'text-text-muted hover:text-text-main'}`}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'compose' && (
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 lg:gap-4 lg:items-start">
        {/* Left column (desktop): recipients + templates */}
        <div className="space-y-4">
          {/* Recipients */}
          <div className="rounded-xl border border-border-light bg-surface p-4">
            <div className="mb-2 flex items-center justify-between">
              <SectionTitle icon={Users} tone="orange" title="Recipients" className="flex-1" />
              <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary"><UserCheck className="h-3 w-3" /> {recipients.length} selected</span>
            </div>
            <p className="mb-3 flex items-center gap-1 text-[11px] text-text-muted"><AtSign className="h-3 w-3 shrink-0" /> {withEmail.length} of {devotees.length} devotees have an email address on file.</p>

            {/* Filters */}
            <div className="mb-1 grid grid-cols-3 gap-2">
              <span className="flex items-center gap-1 text-[11px] font-semibold text-text-muted"><MapPin className="h-3 w-3" /> Area</span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Tag className="h-3 w-3" /> Type</span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-text-muted"><User className="h-3 w-3" /> Gender</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select value={fArea} onChange={(e) => setFArea(e.target.value)} className="min-w-0 rounded-lg border border-border-light bg-bg-base px-2 py-2 text-[12px] text-text-main focus:outline-none">
                <option value="">All areas</option>
                {areaOptions.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
              <select value={fYuvak} onChange={(e) => setFYuvak(e.target.value)} className="min-w-0 rounded-lg border border-border-light bg-bg-base px-2 py-2 text-[12px] text-text-main focus:outline-none">
                <option value="">All types</option>
                {YUVAK_TYPES.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <select value={fGender} onChange={(e) => setFGender(e.target.value)} className="min-w-0 rounded-lg border border-border-light bg-bg-base px-2 py-2 text-[12px] text-text-main focus:outline-none">
                <option value="">All genders</option>
                {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <ReachabilityPills className="mt-2" />
            <button onClick={() => addRecipients(matching)} disabled={matchingNew === 0}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary bg-primary/5 py-2 text-[12px] font-semibold text-primary transition-colors disabled:opacity-40">
              <UserPlus className="h-3.5 w-3.5" /> Add {matchingNew} matching {fArea || fYuvak || fGender ? 'devotee' : ''}{matchingNew === 1 ? '' : 's'}
            </button>

            {/* Search add */}
            <div className="relative mt-2">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-text-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search a devotee to add individually…"
                className="w-full rounded-lg border border-border-light bg-bg-base pl-8 pr-3 py-2 text-[12.5px] text-text-main focus:outline-none focus:ring-2 focus:ring-[#FF862A]" />
              {searchResults.length > 0 && (
                <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-border-light bg-surface shadow-xl">
                  {searchResults.map((d) => (
                    <button key={d.id} onClick={() => { addRecipients([d]); setSearch(''); }} className="flex w-full items-center gap-2 border-b border-border-light px-3 py-2 text-left last:border-0 hover:bg-bg-base">
                      <IconTile icon={User} tone="orange" size="xs" />
                      <span className="min-w-0 flex-1 truncate text-[12.5px]">
                        <span className="font-medium text-text-main">{shortName(d)}</span>
                        <span className="text-[11px] text-text-muted"> · {d.email}</span>
                      </span>
                      <Plus className="h-3.5 w-3.5 shrink-0 text-primary" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Selected chips */}
            {recipients.length > 0 && (
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-text-muted"><UserCheck className="h-3 w-3" /> Selected</p>
                  <button onClick={() => setRecipients([])} className="flex items-center gap-0.5 text-[11px] font-semibold text-red-500"><XCircle className="h-3 w-3" /> Clear all</button>
                </div>
                <div className="mt-1.5 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                  {recipients.map((r) => (
                    <span key={r.email} className="flex items-center gap-1 rounded-full bg-bg-base px-2 py-0.5 text-[11.5px] font-medium text-text-main">
                      <Mail className="h-3 w-3 text-text-muted" /> {r.name || r.email}
                      <button onClick={() => removeRecipient(r.email)} className="text-text-muted hover:text-red-500"><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Templates */}
          <div className="rounded-xl border border-border-light bg-surface p-4">
            <SectionTitle icon={Sparkles} tone="purple" title="Start from a template" sub="Fills subject and message" className="mb-2.5" />
            <div className="flex flex-wrap gap-1.5">
              {templates.map((t) => (
                <button key={t.id || t.name} onClick={() => applyTemplate(t)}
                  className="inline-flex items-center gap-1 rounded-full border border-border-light bg-bg-base px-2.5 py-1 text-[11.5px] font-semibold text-text-muted transition-colors hover:border-primary hover:text-primary">
                  <FileText className="h-3 w-3" /> {t.name}
                </button>
              ))}
              {isAdmin && (
                <button onClick={() => setTab('templates')}
                  className="rounded-full border border-dashed border-border-light bg-bg-base px-2.5 py-1 text-[11.5px] font-semibold text-text-muted transition-colors hover:border-primary hover:text-primary">
                  <Pencil className="mr-1 inline h-3 w-3" />Edit templates
                </button>
              )}
            </div>
          </div>
        </div>{/* /left column */}

        {/* Right column (desktop): the message + send */}
        <div className="mt-4 space-y-4 lg:mt-0">
          {/* Compose */}
          <div className="rounded-xl border border-border-light bg-surface p-4">
            <SectionTitle icon={Mails} tone="blue" title="Message" sub="From Akshar Connect" className="mb-3" />
            <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Type className="h-3 w-3" /> Subject</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} placeholder="Subject"
              className="w-full border-b border-border-light bg-transparent pb-2 text-[14px] font-semibold text-text-main outline-none placeholder:text-text-muted" />
            <span className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><AlignLeft className="h-3 w-3" /> Message</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={9} placeholder="Write your message…"
              className="mt-1 w-full resize-y bg-transparent text-[13px] text-text-main outline-none placeholder:text-text-muted" />
            <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-text-muted"><Lightbulb className="h-3 w-3 text-amber-500" /> Tip: type <code className="rounded bg-bg-base px-1">{'{firstName}'}</code> and each person sees their own name.</p>

            <div className="mt-3 flex items-center justify-between">
              <button onClick={() => setShowPreview((v) => !v)} className="flex items-center gap-1.5 rounded-lg border border-border-light px-3 py-1.5 text-[12px] font-semibold text-text-muted hover:text-text-main">
                {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {showPreview ? 'Hide' : 'Preview'}
              </button>
              <button onClick={send} disabled={sending}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white transition-opacity hover:bg-primary-hover disabled:opacity-50">
                {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send{recipients.length ? ` (${recipients.length})` : ''}
              </button>
            </div>

            {showPreview && (
              <div className="mt-3 overflow-hidden rounded-xl border border-border-light">
                <div className="flex items-center gap-1.5 bg-primary px-4 py-2 text-[12.5px] font-semibold text-white"><Mail className="h-3.5 w-3.5" /> Akshar Connect</div>
                <div className="bg-bg-base p-4">
                  <p className="flex items-center gap-1 text-[11px] text-text-muted"><Type className="h-3 w-3" /> Subject</p>
                  <p className="mb-2 text-[13px] font-semibold text-text-main">{personalize(subject) || '(no subject)'}</p>
                  <p className="whitespace-pre-wrap text-[12.5px] text-text-main">{personalize(body) || '(empty message)'}</p>
                  {recipients[0] && <p className="mt-3 flex items-center gap-1 text-[11px] text-text-muted"><Eye className="h-3 w-3" /> Preview for {recipients[0].name} &lt;{recipients[0].email}&gt;</p>}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>Emails send from the Mandal's Google account and count toward a daily limit{quota != null ? ` (${quota} left today)` : ''}. Recipients without a valid email are skipped automatically.</p>
          </div>
        </div>{/* /right column */}
        </div>
      )}

      {tab === 'history' && (
        <div className="mt-4 grid grid-cols-1 gap-y-2 lg:grid-cols-2 lg:gap-x-4">
          {loadingHist && <p className="flex items-center gap-1.5 text-[12.5px] text-text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…</p>}
          {!loadingHist && campaigns.length === 0 && (
            <div className="rounded-xl border border-dashed border-border-light bg-surface p-10 text-center">
              <IconTile icon={Inbox} tone="slate" size="lg" className="mx-auto" />
              <p className="mt-2 text-[13px] font-semibold text-text-main">No emails sent yet</p>
              <p className="text-[11.5px] text-text-muted">Your sent emails will appear here.</p>
            </div>
          )}
          {campaigns.map((c) => (
            <div key={c.id} className="rounded-xl border border-border-light bg-surface p-3.5">
              <div className="flex items-start gap-2.5">
                <IconTile icon={Mail} tone="blue" />
                <p className="min-w-0 flex-1 text-[13px] font-semibold text-text-main">{c.subject}</p>
                <span className={`inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${TONES.green.pill}`}><CheckCircle2 className="h-2.5 w-2.5" /> {c.sentCount} sent</span>
              </div>
              <p className="mt-1 line-clamp-2 whitespace-pre-wrap pl-[38px] text-[12px] text-text-muted">{c.body}</p>
              <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pl-[38px] text-[11px] text-text-muted">
                <span className="inline-flex items-center gap-0.5"><CalendarClock className="h-3 w-3" /> {fmtDateTime(c.createdOn)}</span>
                {c.createdBy && <span className="inline-flex items-center gap-0.5"><User className="h-3 w-3" /> {c.createdBy}</span>}
                {c.audience && <span className="inline-flex items-center gap-0.5"><Target className="h-3 w-3" /> {c.audience}</span>}
                {Number(c.failedCount) > 0 && <span className="inline-flex items-center gap-0.5 text-red-500"><XCircle className="h-3 w-3" /> {c.failedCount} failed</span>}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'templates' && isAdmin && (
        <div className="mt-4 space-y-3">
          {!editing && (
            <button onClick={() => setEditing({ id: '', name: '', subject: '', body: '' })}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary bg-primary/5 py-2 text-[12.5px] font-semibold text-primary">
              <Plus className="h-3.5 w-3.5" /> New template
            </button>
          )}

          {editing && (
            <div className="space-y-3 rounded-xl border border-primary/30 bg-surface p-4">
              <div className="flex items-center justify-between">
                <SectionTitle icon={editing.id ? Pencil : Plus} tone="orange" title={editing.id ? 'Edit template' : 'New template'} className="flex-1" />
                <button onClick={() => setEditing(null)} className="rounded-lg p-1 text-text-muted hover:text-red-500"><X className="h-4 w-4" /></button>
              </div>
              <span className="-mb-2 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><LayoutTemplate className="h-3 w-3" /> Template name</span>
              <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} maxLength={80}
                placeholder="Template name (e.g. Diwali greeting)"
                className="w-full rounded-lg border border-border-light bg-bg-base px-3 py-2 text-[12.5px] font-semibold text-text-main outline-none focus:ring-2 focus:ring-[#FF862A]" />
              <span className="-mb-2 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Type className="h-3 w-3" /> Subject</span>
              <input value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} maxLength={200}
                placeholder="Subject"
                className="w-full rounded-lg border border-border-light bg-bg-base px-3 py-2 text-[12.5px] text-text-main outline-none focus:ring-2 focus:ring-[#FF862A]" />
              <span className="-mb-2 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><AlignLeft className="h-3 w-3" /> Message</span>
              <textarea value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} rows={8}
                placeholder="Message… use {firstName} to personalize."
                className="w-full resize-y rounded-lg border border-border-light bg-bg-base px-3 py-2 text-[12.5px] text-text-main outline-none focus:ring-2 focus:ring-[#FF862A]" />
              <p className="flex flex-wrap items-center gap-1 text-[11px] text-text-muted"><Lightbulb className="h-3 w-3 text-amber-500" /> Tip: <code className="rounded bg-bg-base px-1">{'{firstName}'}</code> is replaced with each recipient's name.</p>
              <div className="flex justify-end gap-2">
                <button onClick={() => setEditing(null)} className="flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-4 py-2 text-[12.5px] font-semibold text-text-muted"><X className="h-3.5 w-3.5" /> Cancel</button>
                <button onClick={saveTpl} disabled={tplSaving}
                  className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-hover disabled:opacity-50">
                  {tplSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {templates.map((t) => (
              <div key={t.id || t.name} className="rounded-xl border border-border-light bg-surface p-3.5">
                <div className="flex items-start justify-between gap-2.5">
                  <IconTile icon={FileText} tone="purple" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-text-main">{t.name}</p>
                    <p className="flex items-center gap-1 truncate text-[12px] text-text-muted"><Type className="h-3 w-3 shrink-0" /> <span className="truncate">{t.subject}</span></p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button onClick={() => setEditing({ id: t.id || '', name: t.name || '', subject: t.subject || '', body: t.body || '' })}
                      className="rounded-lg p-1.5 text-text-muted hover:text-primary" title="Edit"><Pencil className="h-3.5 w-3.5" /></button>
                    {t.id && (
                      <button onClick={() => deleteTpl(t)} className="rounded-lg p-1.5 text-text-muted hover:text-red-500" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                    )}
                  </div>
                </div>
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap pl-[38px] text-[12px] text-text-muted">{t.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
