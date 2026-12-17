import React, { useState, useMemo, useRef, useEffect } from 'react';
import PageTitle from '../components/PageTitle';
import {
  Tag, Save, Search, ChevronLeft, ChevronRight, User, UserCheck,
  Calendar, MapPin, Phone, Check, X,
} from 'lucide-react';
import { dataService } from '../services/dataService';
import { alertError } from '../utils/sweetAlert';
import { deriveAge, QUALIFICATIONS } from '../services/devoteeSchema';
import { tagsByCategory, tagChipStyle, tagLabel, getMutuallyExclusiveKeys } from '../services/tagCatalog';
import { devoteeMatches } from '../utils/search';
import MultiSelect from '../components/MultiSelect';
import { Filter, Tags, Loader2, CheckCircle2, Users, Mail, Send, HandHeart, ClipboardCheck, Award, Truck, Signal, ListFilter, Eraser, Hash, Hand, Crown, SearchX, MoveHorizontal, ListOrdered, Layers, UserMinus, UserCheck2 } from 'lucide-react';
import { IconTile, SectionTitle } from '../components/Kit';

// Icon + tone per tag category (presentational only).
const CAT_META = {
  invitations: [Send, 'blue'], seva: [HandHeart, 'orange'], attendance: [ClipboardCheck, 'green'],
  classification: [Award, 'purple'], logistics: [Truck, 'teal'], reachability: [Signal, 'pink'],
};
const catMeta = (k) => CAT_META[k] || [Tag, 'slate'];

const AGE_BANDS = {
  under15: { label: 'Under 15', test: (a) => a !== '' && a < 15 },
  '15to45': { label: '15 – 45', test: (a) => a !== '' && a >= 15 && a <= 45 },
  over45: { label: 'Over 45', test: (a) => a !== '' && a > 45 },
};

export default function BulkTagPage() {
  const tagGroups = useMemo(() => tagsByCategory(), []);

  // Working deck of devotees (sorted by name) + search / karyakarta narrowing.
  const [searchQuery, setSearchQuery] = useState('');
  const [karyakarta, setKaryakarta] = useState('');
  // Full Devotee-style filters (#141).
  const [showFilters, setShowFilters] = useState(false);
  const [filterAreas, setFilterAreas] = useState([]);
  const [filterReferences, setFilterReferences] = useState([]);
  const [filterQualifications, setFilterQualifications] = useState([]);
  const [filterAges, setFilterAges] = useState([]);
  const [filterGenders, setFilterGenders] = useState([]);
  const [filterTypes, setFilterTypes] = useState([]);
  const [filterOldNews, setFilterOldNews] = useState([]);
  const [filterReach, setFilterReach] = useState([]);
  // Tag include/exclude filter: pick any tags, then choose to keep devotees that
  // HAVE one of them (include) or that do NOT have any of them (exclude).
  const [filterTags, setFilterTags] = useState([]);
  const [filterTagsMode, setFilterTagsMode] = useState('include'); // 'include' | 'exclude'
  const [allDevotees, setAllDevotees] = useState(
    () => [...dataService.getDevotees()].sort((a, b) => (a.name || '').localeCompare(b.name || '')),
  );
  const karyakartaOptions = useMemo(() => {
    const set = new Set();
    allDevotees.forEach(d => { const k = (d.followupKaryakarta || '').trim(); if (k) set.add(k); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allDevotees]);
  const uniqueAreas = useMemo(() => [...new Set(allDevotees.map(d => d.area).filter(Boolean))].sort(), [allDevotees]);
  const uniqueReferences = useMemo(() => [...new Set(allDevotees.map(d => d.reference).filter(Boolean))].sort(), [allDevotees]);
  const anyFilter = filterAreas.length || filterReferences.length || filterQualifications.length || filterAges.length || filterGenders.length || filterTypes.length || filterOldNews.length || filterReach.length || filterTags.length;
  // All tags (every category) as options for the include/exclude filter.
  const allTagOptions = useMemo(
    () => tagGroups.flatMap(g => g.tags.map(t => ({ value: t.key, label: `${g.category.short}: ${t.label}` }))),
    [tagGroups],
  );

  // Per-devotee draft tag sets: { [id]: string[] }. Seeded from current tags.
  const [draft, setDraft] = useState(() => {
    const m = {};
    allDevotees.forEach(d => { m[d.id] = [...(d.tags || [])]; });
    return m;
  });

  // "Pending only" = devotees not yet given any Reachability rating.
  const [pendingOnly, setPendingOnly] = useState(false);
  const reachKeys = useMemo(
    () => (tagGroups.find(g => g.category.key === 'reachability')?.tags || []).map(t => t.key),
    [tagGroups],
  );
  const hasReach = (id) => (draft[id] || []).some(k => reachKeys.includes(k));

  const deck = useMemo(() => {
    return allDevotees.filter(d => {
      if (karyakarta && (d.followupKaryakarta || '').trim() !== karyakarta) return false;
      // Search matches name / DOB / mobile only (never karyakarta/reference).
      if (searchQuery.trim() && !devoteeMatches(d, searchQuery)) return false;
      if (filterAreas.length && !filterAreas.includes(d.area)) return false;
      if (filterReferences.length && !filterReferences.includes(d.reference)) return false;
      if (filterQualifications.length && !filterQualifications.includes(d.qualification)) return false;
      if (filterAges.length && !filterAges.some(a => AGE_BANDS[a]?.test(deriveAge(d.dob)))) return false;
      if (filterGenders.length && !filterGenders.includes(d.gender)) return false;
      if (filterTypes.length && !filterTypes.includes(d.type)) return false;
      if (filterOldNews.length && !filterOldNews.some(v => {
        const val = v.toLowerCase();
        if (val === 'reference') return String(d.oldNew || '').toLowerCase() === 'reference' || !!String(d.reference || '').trim();
        return String(d.oldNew || '').toLowerCase() === val;
      })) return false;
      // Tag-based filters match the devotee's SAVED tags (d.tags), not the live
      // draft — so un-ticking a filtered tag doesn't instantly drop the card out
      // of the deck mid-edit. It leaves the filtered deck only after Save.
      if (filterReach.length && !filterReach.some(k => (d.tags || []).includes(k))) return false;
      if (filterTags.length) {
        const hasAny = filterTags.some(k => (d.tags || []).includes(k));
        if (filterTagsMode === 'include' && !hasAny) return false;   // keep only those WITH a selected tag
        if (filterTagsMode === 'exclude' && hasAny) return false;    // keep only those WITHOUT any selected tag
      }
      if (pendingOnly && reachKeys.some(k => (draft[d.id] || []).includes(k))) return false;
      return true;
    });
  }, [allDevotees, searchQuery, karyakarta, filterAreas, filterReferences, filterQualifications, filterAges, filterGenders, filterTypes, filterOldNews, filterReach, filterTags, filterTagsMode, pendingOnly, reachKeys, draft]);

  // How many of the (non-pending-filtered) deck still need a rating — for the badge.
  const pendingCount = useMemo(
    () => allDevotees.filter(d => !hasReach(d.id)).length,
    [allDevotees, draft, reachKeys],
  );

  // Keep the freshest deck in a ref so advance logic sees it after it re-filters.
  const deckRef = useRef(deck);
  deckRef.current = deck;

  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Reset the pointer when the filtered deck changes (ignore pendingOnly: there the
  // list shrinks under the pointer and we want to stay on the next pending person).
  useEffect(() => { setIndex(0); }, [searchQuery, karyakarta, filterAreas, filterReferences, filterQualifications, filterAges, filterGenders, filterTypes, filterOldNews, filterReach, filterTags, filterTagsMode, pendingOnly]);
  // Keep the pointer in range as the deck shrinks (e.g. pending-only live filtering).
  useEffect(() => { setIndex(i => (i > deck.length - 1 ? Math.max(deck.length - 1, 0) : i)); }, [deck.length]);

  const current = deck[index] || null;

  // ── Reachability (one-tap rating) + family grouping ───────────────────────
  // The reachability tags are a radio group; we expose a mini family panel so a
  // whole family can be rated in one tap, or each member separately.
  const reachTags = useMemo(
    () => tagGroups.find(g => g.category.key === 'reachability')?.tags || [],
    [tagGroups],
  );

  // Members sharing the current devotee's family (head's id = family key).
  const familyMembers = useMemo(() => {
    if (!current) return [];
    const key = current.familyId || current.id;
    return allDevotees
      .filter(d => (d.familyId || d.id) === key)
      // Head first, then by name.
      .sort((a, b) => {
        const ah = (a.type === 'Primary' || !a.type) ? 0 : 1;
        const bh = (b.type === 'Primary' || !b.type) ? 0 : 1;
        return ah - bh || (a.name || '').localeCompare(b.name || '');
      });
  }, [current, allDevotees]);

  // The reachability key currently chosen for a devotee (in the draft), if any.
  const reachOf = (id) => (draft[id] || []).find(k => reachKeys.includes(k)) || '';

  // Set one reachability key on many devotees at once (radio-style, clears others).
  const setReachForMany = (ids, key) => {
    setDraft(prev => {
      const next = { ...prev };
      ids.forEach(id => {
        const cur = next[id] || [];
        next[id] = [...cur.filter(k => !reachKeys.includes(k)), key];
      });
      return next;
    });
  };

  // Advance to the next devotee that is NOT part of the current family.
  const goPastFamily = () => {
    const famIds = new Set(familyMembers.map(m => m.id));
    setIndex(i => {
      let j = i + 1;
      while (j < deck.length && famIds.has(deck[j].id)) j++;
      return Math.min(j, Math.max(deck.length - 1, 0));
    });
  };

  // After rating a devotee (by id): move to the next family member still unrated
  // (so you finish the whole family), and only then on to the next devotee.
  const advanceAfterRating = (justRatedId) => {
    const nextMember = familyMembers.find(m => m.id !== justRatedId && !hasReach(m.id));
    if (nextMember) {
      const di = deckRef.current.findIndex(d => d.id === nextMember.id);
      if (di >= 0) { setIndex(di); return; }
    }
    if (!pendingOnly) goPastFamily();
  };

  // Count how many devotees have changed vs their stored tags.
  const changedCount = useMemo(() => {
    let n = 0;
    allDevotees.forEach(d => {
      const next = draft[d.id] || [];
      const prev = d.tags || [];
      if (prev.length !== next.length || prev.some(t => !next.includes(t))) n++;
    });
    return n;
  }, [draft, allDevotees]);

  const toggleTag = (id, key) => {
    setDraft(prev => {
      const cur = prev[id] || [];
      if (cur.includes(key)) return { ...prev, [id]: cur.filter(k => k !== key) };
      // Turning a tag ON clears any mutually-exclusive siblings (radio-style).
      const exclusive = getMutuallyExclusiveKeys(key);
      const next = [...cur.filter(k => !exclusive.includes(k)), key];
      return { ...prev, [id]: next };
    });
  };

  const go = (dir) => {
    setIndex(i => Math.min(Math.max(i + dir, 0), Math.max(deck.length - 1, 0)));
  };

  // Swipe handling — swipe left = next, swipe right = previous.
  const touchX = useRef(null);
  const onTouchStart = (e) => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  // Keyboard arrows for desktop.
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deck.length]);

  const handleSaveAll = async () => {
    if (changedCount === 0) return;
    setSaving(true);
    setSuccessMsg('');
    try {
      const entries = allDevotees.map(d => ({ id: d.id, tags: draft[d.id] || [] }));
      const n = await dataService.bulkSetTagsAndSync(entries);
      setSuccessMsg(`Saved tags for ${n} devotee${n === 1 ? '' : 's'}.`);
      // Reseed BOTH the baseline (allDevotees) and the draft from the now-updated
      // records, so changedCount resets to 0 and the Pending filter drops the
      // just-rated devotees instead of showing them as still pending.
      const freshList = [...dataService.getDevotees()].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      setAllDevotees(freshList);
      const fresh = {};
      freshList.forEach(d => { fresh[d.id] = [...(d.tags || [])]; });
      setDraft(fresh);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (e) {
      alertError('Could not save tags', e.message);
    } finally {
      setSaving(false);
    }
  };

  const age = current ? deriveAge(current.dob) : '';
  const curTags = current ? (draft[current.id] || []) : [];

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 animate-slide-up pb-28">
      {/* Header + sticky Save */}
      <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-bg-base/95 backdrop-blur border-b border-border-light">
        <div className="flex items-center justify-between gap-3">
          <PageTitle emoji={<Tags className="h-[18px] w-[18px] text-[#C2620F] dark:text-orange-300" />} title="Bulk Tagger" sub={<span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{allDevotees.length} devotees</span>} />
          <button
            disabled={changedCount === 0 || saving}
            onClick={handleSaveAll}
            className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-hover shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {saving ? 'Saving…' : `Save${changedCount ? ` (${changedCount})` : ''}`}
          </button>
        </div>
        {successMsg && (
          <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />{successMsg}
          </div>
        )}
      </div>

      {/* Search + karyakarta filter */}
      <div className="mt-4 mb-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-text-muted" />
          <input type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search name, DOB (dd-MM-yyyy) or mobile"
            className="w-full rounded-lg border border-border-light bg-surface pl-10 pr-10 py-2 text-[12.5px] font-medium text-text-main outline-none focus:border-primary" />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} title="Clear search"
              className="absolute right-2 top-1.5 grid h-7 w-7 place-items-center rounded-full text-text-muted hover:bg-bg-base hover:text-text-main">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {karyakartaOptions.length > 0 && (
          <select value={karyakarta} onChange={e => setKaryakarta(e.target.value)}
            title="Filter to one karyakarta's devotees"
            className={`rounded-lg border px-3 py-2 text-[12.5px] font-semibold outline-none ${karyakarta ? 'border-primary bg-primary/5 text-text-main' : 'border-border-light bg-surface text-text-muted'}`}>
            <option value="">All karyakartas</option>
            {karyakartaOptions.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        )}
        <button type="button" onClick={() => setShowFilters(v => !v)}
          className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[12.5px] font-semibold ${anyFilter ? 'border-primary bg-primary/5 text-text-main' : 'border-border-light bg-surface text-text-muted'}`}>
          <Filter className="h-3.5 w-3.5" /> Filters{anyFilter ? ` (${[filterAreas,filterReferences,filterQualifications,filterAges,filterGenders,filterTypes,filterOldNews,filterReach,filterTags].reduce((n,a)=>n+a.length,0)})` : ''}
        </button>
        <button type="button" onClick={() => setPendingOnly(v => !v)}
          title="Show only devotees with no Reachability rating yet"
          className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[12.5px] font-semibold ${pendingOnly ? 'border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' : 'border-border-light bg-surface text-text-muted'}`}>
          {pendingOnly ? <Check className="h-3.5 w-3.5" /> : <Tag className="h-3.5 w-3.5" />}
          Pending{pendingOnly ? '' : ` (${pendingCount})`}
        </button>
      </div>

      {/* Full Devotee-style filter panel (#141) */}
      {showFilters && (
        <div className="mb-3 rounded-xl border border-border-light bg-surface shadow-sm p-4 space-y-3">
          <SectionTitle icon={ListFilter} tone="blue" title="Filters" sub="Narrow the deck" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            <MultiSelect label="All Areas" options={uniqueAreas} selected={filterAreas} onChange={setFilterAreas} />
            <MultiSelect label="All References" options={uniqueReferences} selected={filterReferences} onChange={setFilterReferences} />
            <MultiSelect label="All Qualifications" options={QUALIFICATIONS} selected={filterQualifications} onChange={setFilterQualifications} />
            <MultiSelect label="All Ages" options={Object.entries(AGE_BANDS).map(([key, b]) => ({ value: key, label: b.label }))} selected={filterAges} onChange={setFilterAges} />
            <MultiSelect label="All Genders" options={['Male', 'Female']} selected={filterGenders} onChange={setFilterGenders} />
            <MultiSelect label="All Members" options={[{ value: 'Primary', label: 'Family Heads' }, { value: 'Family', label: 'Family Members' }]} selected={filterTypes} onChange={setFilterTypes} />
            <MultiSelect label="All (Old/Ref/New)" options={['Old', 'Reference', 'New']} selected={filterOldNews} onChange={setFilterOldNews} />
            <MultiSelect label="All Reachability" options={reachTags.map(t => ({ value: t.key, label: t.label }))} selected={filterReach} onChange={setFilterReach} />
          </div>
          {/* Tag include / exclude filter — e.g. only devotees WITHOUT the Bal Sabha tag */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
            <div className="inline-flex rounded-lg border border-border-light overflow-hidden text-[11px] font-semibold shrink-0">
              <button type="button" onClick={() => setFilterTagsMode('include')}
                className={`inline-flex items-center gap-1 px-3 py-2 ${filterTagsMode === 'include' ? 'bg-primary text-white' : 'bg-surface text-text-muted hover:text-text-main'}`}>
                <UserCheck2 className="h-3.5 w-3.5" /> Has tag
              </button>
              <button type="button" onClick={() => setFilterTagsMode('exclude')}
                className={`inline-flex items-center gap-1 px-3 py-2 border-l border-border-light ${filterTagsMode === 'exclude' ? 'bg-rose-500 text-white' : 'bg-surface text-text-muted hover:text-text-main'}`}>
                <UserMinus className="h-3.5 w-3.5" /> Missing tag
              </button>
            </div>
            <div className="flex-1 min-w-0">
              <MultiSelect label={filterTagsMode === 'include' ? 'Has any of these tags…' : 'Missing all of these tags…'}
                options={allTagOptions} selected={filterTags} onChange={setFilterTags} />
            </div>
          </div>
          {anyFilter ? (
            <button onClick={() => { setFilterAreas([]); setFilterReferences([]); setFilterQualifications([]); setFilterAges([]); setFilterGenders([]); setFilterTypes([]); setFilterOldNews([]); setFilterReach([]); setFilterTags([]); }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-500 hover:underline"><Eraser className="h-3.5 w-3.5" />Clear all filters</button>
          ) : null}
        </div>
      )}

      {deck.length === 0 || !current ? (
        <div className="flex flex-col items-center gap-2 p-10 text-center text-[12.5px] font-semibold text-text-muted"><IconTile icon={SearchX} tone="slate" size="lg" />No devotees found.</div>
      ) : (
        <>
          {/* Progress */}
          <div className="mb-3 flex items-center justify-between text-[11px] font-semibold text-text-muted">
            <span className="inline-flex items-center gap-1"><ListOrdered className="h-3.5 w-3.5" />{index + 1} of {deck.length}</span>
            <span className="inline-flex items-center gap-1 text-text-muted/70"><MoveHorizontal className="h-3.5 w-3.5" />Swipe or use ← → to move</span>
          </div>

          {/* Devotee card */}
          <div
            key={current.id}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className="rounded-xl border border-border-light bg-surface p-5 shadow-sm animate-fade-in">
            {/* Identity */}
            <div className="flex items-start gap-2.5">
              <IconTile icon={User} tone="orange" size="lg" />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-text-main truncate">{current.name || 'Unnamed'}</p>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-text-muted bg-bg-base border border-border-light rounded-full px-2 py-0.5"><Hash className="h-2.5 w-2.5" />{current.id}</span>
              </div>
            </div>

            {/* Details */}
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
              {current.mobile && (
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-text-muted min-w-0">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-primary/70" /><span className="truncate">{current.mobile}</span>
                </span>
              )}
              {current.dob && (
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-text-muted min-w-0">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                  <span className="truncate">{current.dob}{age !== '' ? ` (${age} yrs)` : ''}</span>
                </span>
              )}
              {current.reference && (
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-text-muted min-w-0">
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                  <span className="truncate"><span className="text-text-muted/70">Ref:</span> {current.reference}</span>
                </span>
              )}
              {current.followupKaryakarta && (
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-text-muted min-w-0">
                  <User className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                  <span className="truncate"><span className="text-text-muted/70">K.K:</span> {current.followupKaryakarta}</span>
                </span>
              )}
              {current.address && (
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-text-muted min-w-0 sm:col-span-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/70" />
                  <span className="truncate">{current.address}</span>
                </span>
              )}
            </div>

            {/* Tags — tap to toggle, grouped by category */}
            <div className="mt-4 space-y-3 border-t border-border-light pt-4">
              {tagGroups.map(({ category, tags }) => (
                <div key={category.key}>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-text-muted"><IconTile icon={catMeta(category.key)[0]} tone={catMeta(category.key)[1]} size="xs" />{category.label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map(t => {
                      const on = curTags.includes(t.key);
                      // Reachability is a one-tap rating: selecting a value auto-advances
                      // to the next devotee so you can race through the whole deck.
                      const autoAdvance = category.key === 'reachability';
                      return (
                        <button key={t.key} onClick={() => {
                          toggleTag(current.id, t.key);
                          // After rating, advance to the next unrated family member first,
                          // then (family done) on to the next devotee.
                          if (autoAdvance && !on) { const id = current.id; setTimeout(() => advanceAfterRating(id), 180); }
                        }}
                          style={on ? tagChipStyle(t.key) : undefined}
                          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-all ${on ? '' : 'border border-border-light text-text-muted hover:border-primary/50 hover:text-text-main'}`}>
                          {on ? <Check className="h-3 w-3" /> : React.createElement(catMeta(category.key)[0], { className: 'h-3 w-3 opacity-60' })}{t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Family panel — rate the whole family at once, or each separately */}
          {familyMembers.length > 1 && (
            <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4 shadow-sm animate-fade-in">
              <SectionTitle icon={Users} tone="orange" title="Family" sub={`${familyMembers.length} members`} className="mb-2" />

              {/* Whole-family quick set */}
              <div className="flex flex-wrap items-center gap-1.5 mb-3 pb-3 border-b border-primary/15">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted mr-1"><Layers className="h-3.5 w-3.5" />Set all:</span>
                {reachTags.map(t => (
                  <button key={t.key}
                    onClick={() => { setReachForMany(familyMembers.map(m => m.id), t.key); if (!pendingOnly) setTimeout(goPastFamily, 180); }}
                    style={tagChipStyle(t.key)}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold opacity-90 hover:opacity-100 transition-all">
                    <Signal className="h-3 w-3" />{t.label}
                  </button>
                ))}
              </div>

              {/* Per-member rows */}
              <div className="space-y-2">
                {familyMembers.map(m => {
                  const chosen = reachOf(m.id);
                  const isCurrent = current && m.id === current.id;
                  return (
                    <div key={m.id}
                      className={`flex flex-wrap items-center gap-1.5 rounded-xl px-2.5 py-1.5 ${isCurrent ? 'bg-surface ring-1 ring-primary/30' : ''}`}>
                      <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-text-main min-w-0 flex-1 truncate">
                        <User className="h-3 w-3 shrink-0 text-text-muted" /><span className="truncate">{m.name || 'Unnamed'}</span>
                        {(m.type === 'Primary' || !m.type) && <span className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-primary/70"><Crown className="h-2.5 w-2.5" />head</span>}
                      </span>
                      {reachTags.map(t => {
                        const on = chosen === t.key;
                        return (
                          <button key={t.key}
                            onClick={() => { setReachForMany([m.id], t.key); if (!on) setTimeout(() => advanceAfterRating(m.id), 180); }}
                            style={on ? tagChipStyle(t.key) : undefined}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${on ? '' : 'border border-border-light text-text-muted hover:border-primary/50 hover:text-text-main'}`}>
                            {on && <Check className="inline h-3 w-3 mr-0.5" />}{t.label}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Prev / Next */}
          <div className="mt-4 flex items-center justify-between gap-3">
            <button onClick={() => go(-1)} disabled={index === 0}
              className="flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-4 py-2 text-[12.5px] font-semibold text-text-main disabled:opacity-40 hover:border-primary transition-all">
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </button>
            <button onClick={() => go(1)} disabled={index >= deck.length - 1}
              className="flex items-center gap-1.5 rounded-lg border border-border-light bg-surface px-4 py-2 text-[12.5px] font-semibold text-text-main disabled:opacity-40 hover:border-primary transition-all">
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
