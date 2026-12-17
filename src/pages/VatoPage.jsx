import React, { useEffect, useMemo, useRef, useState } from 'react';
import PageTitle from '../components/PageTitle';
import { ChevronLeft, ChevronRight, Share2, Sparkles, CalendarDays, Shuffle, BookOpen, Copy, Check, Languages, Bookmark, Hash, Sun, MoveHorizontal, Inbox } from 'lucide-react';
import { IconTile, SectionTitle } from '../components/Kit';

import { dataService } from '../services/dataService';

// Deterministic "day of year" so the Vato-of-the-day matches the 6 AM push.
const dayOfYear = () => {
  const n = new Date();
  const s = new Date(n.getFullYear(), 0, 0);
  return Math.floor((n - s) / 86400000);
};

// Split a cell into its main teaching text and a trailing reference line like
// "ભગવાનનો મહિમા (37.1) / (૧/૧)" so we can show the reference as a chip.
function splitRef(text) {
  const raw = String(text || '').trim();
  if (!raw) return { body: '', ref: '' };
  const lines = raw.split('\n').map((l) => l.trimEnd());
  // find last non-empty line
  let i = lines.length - 1;
  while (i >= 0 && !lines[i].trim()) i--;
  if (i >= 0 && /\([\d.૦-૯/]+\)/.test(lines[i]) && lines[i].trim().length <= 60) {
    const ref = lines[i].trim();
    const body = lines.slice(0, i).join('\n').trim();
    return { body: body || raw, ref };
  }
  return { body: raw, ref: '' };
}

export default function VatoPage({ user }) {
  const [list, setList] = useState(() => dataService.getCachedVato());
  const [idx, setIdx] = useState(0);
  const [lang, setLang] = useState('both'); // both | gu | en
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    dataService.getVato().then((v) => {
      if (!alive) return;
      const clean = (v || []).filter((r) => String(r.Gujarati || '').trim() || String(r.English || '').trim());
      setList(clean);
      setIdx(clean.length ? dayOfYear() % clean.length : 0);
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  // When cache arrives first, still set today's index.
  useEffect(() => {
    if (list.length) setIdx((i) => (i === 0 ? dayOfYear() % list.length : i));
    // eslint-disable-next-line
  }, [list.length]);

  const todayIdx = list.length ? dayOfYear() % list.length : 0;
  const item = list[idx] || {};
  const gu = useMemo(() => splitRef(item.Gujarati), [item.Gujarati]);
  const en = useMemo(() => splitRef(item.English), [item.English]);
  const isToday = idx === todayIdx;

  const go = (d) => setList((l) => { setIdx((i) => (l.length ? (i + d + l.length) % l.length : 0)); return l; });

  // Swipe left = next, swipe right = previous.
  const touchX = useRef(null);
  const [swipeHint, setSwipeHint] = useState(0); // -1 left, 1 right (brief nudge anim)
  const onTouchStart = (e) => { touchX.current = e.changedTouches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 45) return;
    if (dx < 0) { go(1); setSwipeHint(-1); } else { go(-1); setSwipeHint(1); }
    setTimeout(() => setSwipeHint(0), 180);
  };
  const random = () => { if (list.length > 1) { let r = idx; while (r === idx) r = Math.floor(Math.random() * list.length); setIdx(r); } };

  const shareText = [gu.body, gu.ref, '', en.body, en.ref, '', '— Akshar Connect'].filter((x) => x !== undefined).join('\n').trim();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(shareText);
      else {
        // Fallback for older webviews without the async clipboard API.
        const ta = document.createElement('textarea');
        ta.value = shareText; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        document.execCommand('copy'); ta.remove();
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) { /* ignore — clipboard blocked */ }
  };
  const share = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: 'Vato · Akshar Connect', text: shareText }); return; }
    } catch (e) { /* fall through */ }
    try { window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener'); } catch (e) {}
  };

  const dateLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-5 sm:px-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <PageTitle emoji="📖" title="Vato · વાતો" sub={<>Daily teachings to read & reflect</>} />
        {/* Language toggle */}
        <div className="flex items-center rounded-lg border border-border-light bg-bg-base p-0.5 text-[11px] font-semibold">
          <Languages className="mx-1 h-3.5 w-3.5 text-text-muted" />
          {[['both', 'ગુ+EN'], ['gu', 'ગુજ'], ['en', 'EN']].map(([k, label]) => (
            <button key={k} onClick={() => setLang(k)}
              className={`rounded-md px-2.5 py-1 transition-colors ${lang === k ? 'bg-primary text-white' : 'text-text-muted'}`}>{label}</button>
          ))}
        </div>
      </div>

      {/* Desktop: reading card (left) + a clickable index of every Vato (right).
          Mobile (<lg): single column — the index is hidden, so it reads exactly
          as before. */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] lg:gap-6 lg:items-start">
      <div className="min-w-0">

      {loading && list.length === 0 && (
        <div className="mt-5 animate-pulse rounded-xl border border-border-light bg-surface p-8">
          <div className="h-4 w-24 rounded bg-bg-base" />
          <div className="mt-4 space-y-2"><div className="h-4 w-full rounded bg-bg-base" /><div className="h-4 w-5/6 rounded bg-bg-base" /><div className="h-4 w-4/6 rounded bg-bg-base" /></div>
        </div>
      )}

      {!loading && list.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-border-light bg-surface p-10 text-center">
          <IconTile icon={Inbox} tone="amber" size="lg" className="mx-auto" />
          <p className="mt-2 flex items-center justify-center gap-1 text-[13px] font-semibold text-text-main"><Sparkles className="h-3.5 w-3.5 text-primary" />No Vato yet</p>
          <p className="text-[12px] text-text-muted">Add rows to the “Vato” sheet (SN · Gujarati · English) and they’ll appear here.</p>
        </div>
      )}

      {list.length > 0 && (
        <>
          {/* The card — swipe left/right to change */}
          <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
            style={{ transform: swipeHint ? `translateX(${swipeHint * 6}px)` : 'none', transition: 'transform 160ms ease' }}
            className="relative mt-5 touch-pan-y select-none overflow-hidden rounded-[28px] border border-[#F0C9A0]/60 bg-gradient-to-br from-[#FFF7EF] to-[#FFEBD7] shadow-sm dark:border-amber-900/40 dark:from-amber-950/30 dark:to-orange-950/20">
            {/* glow */}
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#FF862A]/20 blur-3xl" />
            <div className="relative p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[11px] font-bold text-[#B45309] shadow-sm dark:bg-black/30 dark:text-amber-300">
                  <CalendarDays className="h-3.5 w-3.5" /> {isToday ? `Today · ${dateLabel}` : `Vato #${item.SN || idx + 1}`}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309]/70 dark:text-amber-300/70"><BookOpen className="h-3.5 w-3.5" />{idx + 1} / {list.length}</span>
              </div>

              {/* Gujarati */}
              {(lang === 'both' || lang === 'gu') && gu.body && (
                <div className="mt-4">
                  <p className="whitespace-pre-line text-[17px] leading-[1.85] font-semibold text-[#3A2A1A] dark:text-amber-50" style={{ fontFamily: '"Noto Sans Gujarati","Shruti","Gujarati Sangam MN",sans-serif' }}>
                    {gu.body}
                  </p>
                  {gu.ref && <span className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white/60 px-2.5 py-1 text-[12px] font-semibold text-[#92400E] dark:bg-black/30 dark:text-amber-300"><Bookmark className="h-3 w-3" />{gu.ref}</span>}
                </div>
              )}

              {/* Divider */}
              {lang === 'both' && gu.body && en.body && (
                <div className="my-5 flex items-center gap-2">
                  <span className="h-px flex-1 bg-[#E0B384]/50" />
                  <Sparkles className="h-3.5 w-3.5 text-[#E07C24]" />
                  <span className="h-px flex-1 bg-[#E0B384]/50" />
                </div>
              )}

              {/* English */}
              {(lang === 'both' || lang === 'en') && en.body && (
                <div className={lang === 'en' ? 'mt-4' : ''}>
                  <p className="whitespace-pre-line text-[15px] leading-[1.75] text-[#5B4636] dark:text-amber-100/90">{en.body}</p>
                  {en.ref && <span className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white/60 px-2.5 py-1 text-[11px] font-semibold text-[#92400E] dark:bg-black/30 dark:text-amber-300"><Bookmark className="h-3 w-3" />{en.ref}</span>}
                </div>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="mt-4 flex items-center justify-between gap-2">
            <button onClick={() => go(-1)} className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-light bg-surface text-text-main hover:border-primary active:scale-95">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              {!isToday && (
                <button onClick={() => setIdx(todayIdx)} className="flex items-center gap-1 rounded-lg border border-border-light bg-surface px-3 py-2.5 text-[12px] font-semibold text-text-main hover:border-primary"><Sun className="h-3.5 w-3.5 text-primary" />Today</button>
              )}
              <button onClick={random} title="Random" className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-light bg-surface text-text-main hover:border-primary active:scale-95">
                <Shuffle className="h-4 w-4" />
              </button>
              <button onClick={copy} title="Copy to clipboard"
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold active:scale-95 transition-colors ${copied ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'border-border-light bg-surface text-text-main hover:border-primary'}`}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Copied' : 'Copy'}
              </button>
              <button onClick={share} className="flex items-center gap-1.5 rounded-xl bg-gradient-to-br from-[#FF9D52] to-[#E56F18] px-4 py-2.5 text-[13px] font-semibold text-white shadow-md shadow-primary/30 active:scale-95">
                <Share2 className="h-4 w-4" /> Share
              </button>
            </div>
            <button onClick={() => go(1)} className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-light bg-surface text-text-main hover:border-primary active:scale-95">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-text-muted"><MoveHorizontal className="h-3.5 w-3.5" />Swipe to read more · <Sparkles className="h-3 w-3 text-primary" />a new Vato arrives every morning 🙏</p>
        </>
      )}
      </div>{/* /left reading column */}

      {/* Index — desktop only. Click any entry to jump to it. */}
      {list.length > 0 && (
        <aside className="hidden lg:block mt-5">
          <div className="overflow-hidden rounded-xl border border-border-light bg-surface shadow-sm">
            <div className="border-b border-border-light bg-bg-base px-3 py-2.5">
              <SectionTitle icon={BookOpen} tone="orange" title="All Vato"
                right={<span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-text-muted"><Hash className="h-3 w-3" />{list.length}</span>} />
            </div>
            <div className="max-h-[72vh] overflow-y-auto p-2">
              {list.map((it, i) => {
                const g = splitRef(it.Gujarati);
                const e = splitRef(it.English);
                const preview = (g.body || e.body || '').replace(/\s+/g, ' ').trim().slice(0, 72);
                const active = i === idx;
                return (
                  <button key={i} onClick={() => setIdx(i)}
                    className={`mb-1 w-full rounded-xl px-3 py-2 text-left transition-colors ${active ? 'bg-primary/10' : 'hover:bg-bg-base'}`}>
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold ${active ? 'text-primary' : 'text-text-muted'}`}><Hash className="h-2.5 w-2.5" />{it.SN || i + 1}</span>
                      {i === todayIdx && <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 text-[9px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><Sun className="h-2.5 w-2.5" />TODAY</span>}
                    </div>
                    <div className={`truncate text-xs ${active ? 'font-semibold text-primary' : 'text-text-main'}`}
                      style={{ fontFamily: '"Noto Sans Gujarati","Shruti","Gujarati Sangam MN",sans-serif' }}>
                      {preview || '—'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      )}
      </div>{/* /grid */}
    </div>
  );
}
