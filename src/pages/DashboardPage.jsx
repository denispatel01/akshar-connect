import React, { useState, useEffect, useRef } from 'react';
import { shortName } from '../utils/names';
import {
  Users,
  TrendingUp,
  Sparkles,
  UserPlus,
  Cake,
  PhoneCall,
  Home,
  Award,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Phone,
  MapPin,
  User,
  UserCheck,
  Star,
  MessageSquare,
  X,
  Heart,
  MessageCircle,
  Film,
  Plus,
  ArrowRight,
  Search,
  LayoutGrid,
} from 'lucide-react';
import { dataService } from '../services/dataService';
import { ghariService } from '../services/ghariService';
import DarshanSlider from '../components/DarshanSlider';
import { IconTile } from '../components/Kit';
import { getAllNavItems } from '../utils/navItems';
import { ReachHero, ReachTiles, PriorityCard, SwayamSevakCard, reachCounts, isPriority, isSwayamSevak, TOTAL_KEYS, SADBHAV_KEYS } from '../components/ReachDashboard';
import { useReachFilter } from '../context/ReachabilityFilter';
import { scopeDevotees, isScopedUser } from '../utils/myDevotees';
import { tagLabel, tagChipStyle, tagsByCategory } from '../services/tagCatalog';

import { pickRotatingThought, displayThoughtDate } from '../utils/thoughtRotation';
import { isBirthdayToday, upcomingBirthdays, birthdayLabel, birthdayDate } from '../utils/birthdays';

const MONTHS_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dobShort(dob) {
  if (!dob) return '—';
  const d = new Date(dob);
  if (isNaN(d.getTime())) return dob;
  return `${String(d.getDate()).padStart(2, '0')}-${MONTHS_ABBR[d.getMonth()]}-${d.getFullYear()}`;
}
function birthdayWaLink(d) {
  const num = String(d.whatsapp || d.mobile || '').replace(/\D/g, '');
  if (!num) return null;
  const to = num.length === 10 ? '91' + num : num;
  const first = d.firstName || (d.name || '').split(' ')[0] || '';
  const msg = encodeURIComponent(`Jai Swaminarayan ${first}! 🎂🎉 Aapne Janmadin ni khoob khoob shubhkaamnao. Prabhu Shreeji Maharaj ane Guruhari aapne sada sukhi ane satsangmay rakhe. 🙏`);
  return `https://wa.me/${to}?text=${msg}`;
}

// Relative "time ago" for feed cards.
function feedTimeAgo(iso) {
  const d = new Date(iso); if (isNaN(d.getTime())) return '';
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'now';
  const m = Math.floor(s / 60); if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h`;
  const dd = Math.floor(h / 24); return `${dd}d`;
}

// Compact Feed preview shown on the Home page so posts are seen without navigating.
function FeedPreview({ setActivePage }) {
  const [posts, setPosts] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  React.useEffect(() => {
    let alive = true;
    dataService.getFeed({ limit: 8 }).then((r) => { if (alive) { setPosts(r.posts || []); setLoading(false); } });
    return () => { alive = false; };
  }, []);
  const firstMedia = (p) => { try { const m = JSON.parse(p.mediaJson || '[]'); return m[0] || null; } catch { return null; } };

  return (
    <div className="rounded-xl border border-border-light bg-surface p-5 shadow-xs sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-text-main">
          <Sparkles className="h-5 w-5 text-[#FF862A]" /> Feed
        </h2>
        <button onClick={() => setActivePage('feed')} className="flex items-center gap-1 text-xs font-bold text-[#FF862A] hover:underline">
          Open Feed <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Share prompt */}
      <button onClick={() => setActivePage('feed')}
        className="mb-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-border-light bg-bg-base px-4 py-3 text-left transition-colors hover:border-primary/40">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF9D52] to-[#E56F18] text-white"><Plus className="h-4 w-4" /></span>
        <span className="text-sm font-semibold text-text-muted">Share a photo or moment with the Mandal…</span>
      </button>

      {loading && (
        <div className="flex gap-3 overflow-hidden">
          {[0, 1, 2].map((i) => <div key={i} className="h-44 w-36 shrink-0 animate-pulse rounded-xl bg-bg-base" />)}
        </div>
      )}

      {!loading && posts.length === 0 && (
        <p className="rounded-xl border border-dashed border-border-light bg-bg-base px-4 py-6 text-center text-xs font-semibold text-text-muted">
          No posts yet — be the first to share 🙏
        </p>
      )}

      {!loading && posts.length > 0 && (
        <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
          {posts.map((p) => {
            const media = firstMedia(p);
            return (
              <button key={p.id} onClick={() => setActivePage('feed')}
                className="w-40 shrink-0 snap-start overflow-hidden rounded-xl border border-border-light bg-bg-base text-left transition-transform active:scale-[0.98]">
                <div className="relative h-36 w-full bg-gradient-to-br from-bg-base to-border-light">
                  {media && media.type === 'image' && <img src={media.url} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  {media && media.type === 'video' && (
                    <div className="flex h-full w-full items-center justify-center bg-black/80"><Film className="h-7 w-7 text-white/90" /></div>
                  )}
                  {!media && (
                    <div className="flex h-full w-full items-center justify-center p-3">
                      <p className="line-clamp-4 text-[12px] font-semibold text-text-main">{p.caption || p.description || '🙏'}</p>
                    </div>
                  )}
                  <span className="absolute left-2 top-2 rounded-full bg-black/50 px-2 py-0.5 text-[9px] font-bold text-white">{feedTimeAgo(p.createdOn)}</span>
                </div>
                <div className="p-2.5">
                  <p className="truncate text-[11px] font-bold text-text-main">{p.authorName || 'Member'}</p>
                  {p.caption && <p className="mt-0.5 line-clamp-2 text-[11px] text-text-muted">{p.caption}</p>}
                  <div className="mt-1.5 flex items-center gap-3 text-[10px] font-bold text-text-muted">
                    <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {p.likeCount || 0}</span>
                    <span className="flex items-center gap-1"><MessageCircle className="h-3 w-3" /> {p.commentCount || 0}</span>
                  </div>
                </div>
              </button>
            );
          })}
          <button onClick={() => setActivePage('feed')}
            className="flex w-28 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-light bg-bg-base text-text-muted transition-colors hover:border-primary/40 hover:text-primary">
            <ArrowRight className="h-5 w-5" />
            <span className="text-[11px] font-bold">View all</span>
          </button>
        </div>
      )}
    </div>
  );
}

// A devotee's family key — members share their head's familyId; a head uses its
// own id. Distinct keys = distinct families (matches the directory's count).
const famKey = (d) => String(d.familyId || d.id);

// Counts per tag — how many FAMILIES (and, secondarily, devotees) carry each tag.
// A family counts once for a tag if any of its members has it. This is what the
// seva team needs: padhramani / annakut / ghaari are done per home, not per person.
function TagCounts({ devotees, onOpenTag }) {
  const [open, setOpen] = useState(() => ({ seva: true, attendance: true })); // seva & attendance expanded first
  const stats = React.useMemo(() => {
    const m = {};
    const isMale = (d) => /^m/i.test(String(d.gender || '').trim());
    const isFemale = (d) => /^f/i.test(String(d.gender || '').trim());
    devotees.forEach((d) => {
      const tags = Array.isArray(d.tags) ? d.tags : [];
      const fk = famKey(d);
      const male = isMale(d), female = isFemale(d);
      tags.forEach((t) => {
        const s = m[t] || (m[t] = { fam: new Set(), dev: 0, m: 0, f: 0 });
        s.fam.add(fk); s.dev++; if (male) s.m++; else if (female) s.f++;
      });
    });
    return m;
  }, [devotees]);
  const groups = tagsByCategory();

  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#FF862A]">
        <Users className="h-4 w-4" /> Families by tag
      </h3>
      <p className="mb-3 -mt-1 text-xs font-semibold text-text-muted">The big number is how many families have each tag. Tap a tag to open its list.</p>
      <div className="space-y-2.5">
        {groups.map(({ category, tags }) => {
          const isOpen = !!open[category.key];
          return (
            <div key={category.key} className="overflow-hidden rounded-xl border border-border-light bg-surface">
              <button type="button" onClick={() => setOpen((o) => ({ ...o, [category.key]: !o[category.key] }))}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-black/5">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: category.color.dot }} />
                  <span className="truncate text-sm font-bold text-text-main">{category.label}</span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="divide-y divide-border-light border-t border-border-light">
                  {tags.map((t) => {
                    const st = stats[t.key] || { fam: new Set(), dev: 0, m: 0, f: 0 };
                    const fam = st.fam.size;
                    return (
                      <button key={t.key} type="button" onClick={() => onOpenTag(t.key)}
                        title={`Open ${t.label}`}
                        className="flex w-full flex-col gap-3 px-4 py-4 text-left transition-colors hover:bg-bg-base active:bg-black/5">
                        {/* Top line: tag name + the headline family count */}
                        <div className="flex items-center justify-between gap-3">
                          <span style={tagChipStyle(t.key)} className="rounded-full px-3 py-1 text-sm font-bold">{t.label}</span>
                          <span className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-extrabold text-text-main tabular-nums">{fam}</span>
                            <span className="text-xs font-semibold text-text-muted">families</span>
                            <ChevronRight className="ml-1 h-4 w-4 text-text-muted" />
                          </span>
                        </div>
                        {/* Second line: plain, spaced breakdown */}
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pl-1 text-sm">
                          <span className="font-semibold text-text-muted"><span className="font-extrabold text-text-main tabular-nums">{st.dev}</span> devotees</span>
                          <span className="font-semibold text-blue-600"><span className="font-extrabold tabular-nums">{st.m}</span> male</span>
                          <span className="font-semibold text-pink-600"><span className="font-extrabold tabular-nums">{st.f}</span> female</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function DashboardPage({ setActivePage, user }) {
  const [devotees, setDevotees] = useState([]);
  const [thoughts, setThoughts] = useState([]);
  const [expandedBday, setExpandedBday] = useState(null);
  const [showTodayBdays, setShowTodayBdays] = useState(false);

  useEffect(() => {
    // A Sevak's numbers cover only the families they look after (utils/myDevotees).
    const read = () => { setDevotees(scopeDevotees(user, dataService.getDevotees())); setThoughts(dataService.getThoughts()); };
    read();
    // Refresh counts in place when the background live-refresh finishes (#147).
    window.addEventListener('ac-data-refreshed', read);
    return () => window.removeEventListener('ac-data-refreshed', read);
  }, []);

  const totalDevotees = devotees.length;
  // Ambrish & Sahradyi are shown as mutually exclusive groups (a devotee tagged
  // both is counted in neither, matching the directory's Ambrish/Sahradyi views).
  const ambrishCount = devotees.filter(d => d.tags?.includes('ambrish') && !d.tags?.includes('sahradyi')).length;
  const sahradyiCount = devotees.filter(d => d.tags?.includes('sahradyi') && !d.tags?.includes('ambrish')).length;
  const oldCount = devotees.filter(d => String(d.oldNew || '').trim().toLowerCase() === 'old').length;
  // One family per head (Primary member) — same definition the directory uses,
  // so the family count matches everywhere.
  const familiesCount = devotees.filter(d => d.type === 'Primary').length;
  // "Needs attention" counts (actionable data gaps), split by gender so the team
  // can hand male/female lists to the right karyakarta.
  const isMale = (d) => /^m/i.test(String(d.gender || '').trim());
  const isFemale = (d) => /^f/i.test(String(d.gender || '').trim());
  const missingMobile = devotees.filter(d => !String(d.mobile || '').replace(/\D/g, ''));
  const missingDob = devotees.filter(d => !String(d.dob || '').trim());
  const noGender = (d) => !isMale(d) && !isFemale(d); // gender blank/unrecognized
  const nMissingMobileM = missingMobile.filter(isMale).length;
  const nMissingMobileF = missingMobile.filter(isFemale).length;
  const nMissingMobileU = missingMobile.filter(noGender).length;
  const nMissingDobM = missingDob.filter(isMale).length;
  const nMissingDobF = missingDob.filter(isFemale).length;
  const nMissingDobU = missingDob.filter(noGender).length;
  const ghariPendingKg = React.useMemo(() => {
    try { return ghariService.pendingDeliveryKg(ghariService.getSeason()); } catch (e) { return 0; }
  }, []);
  const fmtKg = (k) => `${Number.isInteger(k) ? k : (Math.round(k * 10) / 10)} kg`;
  // Gender splits + family-head splits.
  const maleCount = devotees.filter(d => d.gender === 'Male').length;
  const femaleCount = devotees.filter(d => d.gender === 'Female').length;
  const maleHeadCount = devotees.filter(d => d.type === 'Primary' && d.gender === 'Male').length;
  const femaleHeadCount = devotees.filter(d => d.type === 'Primary' && d.gender === 'Female').length;
  // Karyakartas (by the follow-up karyakarta each devotee is assigned to), split by
  // the karyakarta's own gender (resolved by matching the name to a devotee record).
  // Click a name to open the devotees under that karyakarta.
  const karyakartaPanes = React.useMemo(() => {
    const norm = (s) => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ')
      .split(/\s+/).map((t) => t.replace(/(bhai|ben|kumar)$/i, '')).join(' ')
      .replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
    // Gender lookup from the Devotees themselves — by mobile (reliable) and by name.
    const genderByMobile = new Map();
    const genderByName = new Map();
    devotees.forEach((d) => {
      const mob = last10(d.mobile); if (mob && d.gender && !genderByMobile.has(mob)) genderByMobile.set(mob, d.gender);
      const k = norm(d.name); if (k && d.gender && !genderByName.has(k)) genderByName.set(k, d.gender);
    });
    // One group per follow-up karyakarta, remembering a representative mobile so we
    // can resolve the karyakarta's gender from their own record.
    const groups = new Map(); // name -> { count, mobile }
    devotees.forEach((d) => {
      const k = String(d.followupKaryakarta || '').trim(); if (!k) return;
      const g = groups.get(k) || { count: 0, mobile: '' };
      g.count++;
      if (!g.mobile && d.followupKaryakartaMobile) g.mobile = last10(d.followupKaryakartaMobile);
      groups.set(k, g);
    });
    const male = [], female = [], other = [];
    [...groups.entries()].forEach(([name, info]) => {
      // Resolve the karyakarta's gender from THEIR OWN devotee record (by name)
      // first — the follow-up mobile is often a shared/household number (e.g. a
      // wife listed with her husband's phone), so trusting it mis-sorts women
      // into the male list. Mobile is only a fallback when the name doesn't match.
      const gender = genderByName.get(norm(name)) || (info.mobile && genderByMobile.get(info.mobile)) || '';
      const row = { name, count: info.count };
      if (gender === 'Female') female.push(row); else if (gender === 'Male') male.push(row); else other.push(row);
    });
    const srt = (arr) => arr.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    return { male: srt(male), female: srt(female), other: srt(other) };
  }, [devotees]);
  const picked = pickRotatingThought(thoughts);
  const todaysThought = picked.thought || {
    author: 'Mahant Swami Maharaj',
    thought: 'Ekta, Samp, and Suhradbhav are the true ornaments of a Satsangi.',
    date: '2026-09-19',
  };
  const birthdaysToday = devotees.filter(d => isBirthdayToday(d.dob));
  const upcoming = upcomingBirthdays(devotees, 30).slice(0, 8); // today + next 30 days

  // Thought slider — all thoughts, starting on today's rotating pick.
  const thoughtSlides = thoughts.length ? thoughts : [todaysThought];
  const thoughtScrollRef = useRef(null);
  useEffect(() => {
    const el = thoughtScrollRef.current;
    if (!el) return;
    const idx = Math.max(0, thoughtSlides.indexOf(picked.thought));
    const child = el.children[idx];
    if (child) el.scrollLeft = child.offsetLeft - el.offsetLeft;
  }, [thoughts.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const slideThought = (dir) => {
    const el = thoughtScrollRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  };

  const statCardCls =
    'rounded-xl border border-border-light bg-surface p-5 shadow-xs transition-all hover:shadow-md hover:border-primary/30 text-left w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#003158]';

  const openDevotees = (devoteesPreset) => setActivePage('devotees', { devoteesPreset });
  const openByTag = (key) => setActivePage('devotees', { filterPreset: { tags: [key] } });
  const scrollToKaryakartas = () => { try { document.getElementById('kk-panes')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} };

  const isDevotee = user?.role === 'Devotee';
  // Reach tiles → open the directory filtered to that reach tier.
  const { setSel: setReachSel } = useReachFilter();
  const reach = reachCounts(devotees);
  const openReach = (key) => {
    const keys = key === 'sadbhav' ? SADBHAV_KEYS : key === 'none' ? [] : [key];
    setReachSel(keys); openDevotees('total');
  };
  // Totals count Regular + Sadbhav only; open the directory with that reach set.
  const openCounted = (preset) => { setReachSel(TOTAL_KEYS); openDevotees(preset); };

  // Mobile: single column (grid-cols-1 = identical stack). Desktop: a real
  // multi-column dashboard via lg:col-span / lg:order — DOM order is unchanged so
  // mobile looks exactly the same.
  return (
    <div className="w-full max-w-none 2xl:max-w-[1600px] 2xl:mx-auto px-4 py-6 sm:px-6 grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start">
      {/* Search bar — a big, tappable field (like a store's search) that opens the
          global search overlay. Sits at the very top, full width. */}
      <button
        onClick={() => window.dispatchEvent(new Event('ac-open-search'))}
        className="flex w-full items-center gap-3 rounded-xl border border-border-light bg-surface px-4 py-3.5 text-left shadow-xs transition-colors hover:border-primary/40 lg:col-span-3 lg:order-0"
      >
        <Search className="h-5 w-5 shrink-0 text-text-muted" />
        <span className="truncate text-sm text-text-muted">Search devotees, vato, events &amp; more…</span>
      </button>

      {/* Welcome — staff get the reach hero + tiles (same look as Basic mode). */}
      {!isDevotee ? (
        <div className="space-y-3 lg:col-span-3 lg:order-1">
          <ReachHero
            title={`${String(user?.name || '').split(' ')[0] || 'Welcome'}, ${isScopedUser(user) ? 'your devotees' : 'our mandal'}`}
            counts={reach}
            stats={[
              [reach.total, 'devotees', () => openCounted('total')],
              [reach.families, 'families', () => openCounted('families')],
              [reach.ambrish, 'ambrish', () => openCounted('ambrish')],
              // Karyakarta / Swayam Sevak boxes appear only when there are any.
              ...(() => { const n = devotees.filter(d => (d.tags || []).includes('karyakarta')).length; return n ? [[n, 'karyakarta', () => openByTag('karyakarta')]] : []; })(),
              ...(() => { const n = devotees.filter(isSwayamSevak).length; return n ? [[n, 'swayam sevak', () => document.getElementById('swayam-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' })]] : []; })(),
            ]}
            action={(
              <button onClick={() => setActivePage('devotees')}
                className="hidden sm:flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-black text-[#E56F18] shadow-md transition-all hover:bg-white/90 active:scale-95">
                <Users className="h-4 w-4" /> Devotees
              </button>
            )}
          />
          <ReachTiles counts={reach} onPick={openReach} ofLabel={isScopedUser(user) ? 'of your devotees' : 'of all devotees'} />
          {/* Devotees introduced by Rakeshbhai / Ashishbhai — follow up first. */}
          <PriorityCard list={devotees.filter(isPriority).sort((a, b) => String(a.name).localeCompare(String(b.name)))}
            onOpen={(d) => setActivePage('devotees', { openDevoteeId: d.id })} />
          <div id="swayam-card" className="scroll-mt-20" />
          <SwayamSevakCard whole={!isScopedUser(user)} list={devotees.filter(isSwayamSevak).sort((a, b) => String(a.followupKaryakarta || '').localeCompare(String(b.followupKaryakarta || '')) || String(a.name).localeCompare(String(b.name)))}
            onOpen={(d) => setActivePage('devotees', { openDevoteeId: d.id })} />
        </div>
      ) : (
      <div className="relative overflow-hidden rounded-xl border border-[#F8DCC1] bg-gradient-to-br from-[#FFF3E8] to-[#FDE6D0] p-4 text-[#7C3D0C] dark:border-orange-950 dark:from-orange-950/50 dark:to-orange-950/20 dark:text-orange-100 sm:p-5 lg:col-span-3 lg:order-1">
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] text-[#A2612A] dark:text-orange-300 mb-1">
              <ShieldCheck className="h-4 w-4" /> Role: {user?.role || 'Devotee'}
            </div>
            <h1 className="text-base font-semibold sm:text-lg">
              Jai Swaminarayan, {user?.name || 'Devotee'}!
            </h1>
            <p className="mt-1 text-[12px] text-[#A2612A] dark:text-orange-300 max-w-xl">
              Everything for our Mandal in one place — daily Vato & darshan, the community Feed, your Swadhyay, Calendar & Seva, devotees, events, announcements and more. 🙏
            </p>
          </div>

          <button
            onClick={() => setActivePage('devotees')}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-medium text-white transition-all hover:bg-primary-hover active:scale-95"
          >
            <Users className="h-5 w-5" /> View Devotees
          </button>
        </div>
      </div>

      )}

      {/* Darshan + Today's Inspiration — side by side on desktop (half each),
          stacked full-width on mobile. Darshan sits first, right after the banner. */}
      {/* Quick tools — Groww-style row of coloured icon shortcuts (only pages this user can open). */}
      {(() => {
        const want = ['attendance', 'followups', 'calendar', 'swadhyay', 'reports', 'bus', 'vato', 'feed'];
        const items = getAllNavItems(user, 'advanced');
        const tools = want.map(id => items.find(i => i.id === id)).filter(Boolean).slice(0, 8);
        if (tools.length < 3) return null;
        const tints = ['green', 'pink', 'blue', 'purple', 'teal', 'amber', 'orange', 'slate'];
        return (
          <div className="rounded-xl border border-border-light bg-surface p-3 lg:col-span-3 lg:order-2">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted"><LayoutGrid className="h-3.5 w-3.5" /> Quick tools</p>
            <div className="grid grid-cols-4 gap-y-3 sm:grid-cols-8">
              {tools.map((t, i) => (
                <button key={t.id} onClick={() => setActivePage(t.id)} className="flex flex-col items-center gap-1 text-center">
                  <IconTile icon={t.icon} tone={tints[i % tints.length]} size="lg" />
                  <span className="text-[10.5px] leading-tight text-text-main">{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:col-span-3 lg:order-2 lg:items-start">
        <DarshanSlider />
        <div className="rounded-xl border border-border-light bg-surface shadow-xs relative overflow-hidden flex flex-col">
        <div className="w-full p-6 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#FF862A]">
              <Sparkles className="h-4 w-4" /> Today's Inspiration
            </span>
            {thoughtSlides.length > 1 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={() => slideThought(-1)} aria-label="Previous thought"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-border-light text-text-main hover:bg-bg-base">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button onClick={() => slideThought(1)} aria-label="Next thought"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-border-light text-text-main hover:bg-bg-base">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div ref={thoughtScrollRef}
            className="flex snap-x snap-mandatory overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {thoughtSlides.map((t, i) => (
              <div key={i} className="snap-center shrink-0 w-full pr-1">
                <p className="text-lg font-semibold text-text-main italic leading-relaxed">
                  "{t.thought}"
                </p>
                <p className="mt-3 text-xs font-semibold text-text-muted">
                  <span className="text-text-main/70">{t.author}</span>
                  {t.date ? <span> · {displayThoughtDate(t.date)}</span> : null}
                </p>
              </div>
            ))}
          </div>
          {thoughtSlides.length > 1 && (
            <p className="mt-3 text-[11px] font-semibold text-[#B7C4D2]">Swipe or use the arrows to read more thoughts →</p>
          )}
        </div>
        <img
          src={`${import.meta.env.BASE_URL}images/quote-rajipo.webp`}
          alt="Kariye aej kaam jema Taro Rajipo"
          className="w-full object-contain bg-[#001a33] lg:max-h-[22rem]"
          loading="lazy"
        />
        </div>
      </div>

      {/* Needs attention — actionable data gaps (staff only) */}
      {!isDevotee && (() => {
        const isAdmin = user?.role === 'Admin';
        const chips = [];
        if (birthdaysToday.length) chips.push({ key: 'bday', label: `${birthdaysToday.length} birthday${birthdaysToday.length === 1 ? '' : 's'} today`, icon: Cake, cls: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900', onClick: () => setShowTodayBdays(true) });
        // Ghari seva season is over — the "to collect" chip is hidden. Re-enable
        // by restoring this push when Ghari collection is active again.
        // if (ghariPendingKg > 0) chips.push({ key: 'ghari', label: `${fmtKg(ghariPendingKg)} Ghari to collect`, icon: TrendingUp, cls: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900', onClick: () => setActivePage('ghari') });
        const roseCls = 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900';
        const amberCls = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900';
        // Separate male / female chips so each list goes to the right karyakarta.
        if (isAdmin && nMissingMobileM) chips.push({ key: 'mob-m', label: `${nMissingMobileM} missing mobile (male)`, icon: Phone, cls: roseCls, onClick: () => setActivePage('data') });
        // Female mobiles are intentionally not collected — don't flag them as missing.
        if (isAdmin && nMissingMobileU) chips.push({ key: 'mob-u', label: `${nMissingMobileU} missing mobile (unspecified)`, icon: Phone, cls: roseCls, onClick: () => setActivePage('data') });
        if (isAdmin && nMissingDobM) chips.push({ key: 'dob-m', label: `${nMissingDobM} missing DOB (male)`, icon: Star, cls: amberCls, onClick: () => setActivePage('data') });
        if (isAdmin && nMissingDobF) chips.push({ key: 'dob-f', label: `${nMissingDobF} missing DOB (female)`, icon: Star, cls: amberCls, onClick: () => setActivePage('data') });
        if (isAdmin && nMissingDobU) chips.push({ key: 'dob-u', label: `${nMissingDobU} missing DOB (unspecified)`, icon: Star, cls: amberCls, onClick: () => setActivePage('data') });
        if (!chips.length) return null;
        return (
          <div className="rounded-xl border border-border-light bg-surface p-4 shadow-xs lg:col-span-3 lg:order-3">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-muted">
              <TrendingUp className="h-4 w-4 text-[#FF862A]" /> Needs attention
            </p>
            <div className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <button key={c.key} onClick={c.onClick}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-transform active:scale-95 ${c.cls}`}>
                  <c.icon className="h-3.5 w-3.5" /> {c.label}
                  <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Stats Summary Cards — bifurcated into Male & Female sections because some
          labels only make sense per gender. Total Devotees & Families appear in both. */}
      <div className="lg:col-span-2 lg:order-4 space-y-6">
        {!isDevotee ? (<>
        {/* Overview numbers now live in the hero above. */}
        {/* Families by tag — every tag, categorized + collapsible, family count */}
        <TagCounts devotees={devotees} onOpenTag={openByTag} />
        </>) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <button type="button" onClick={() => setShowTodayBdays(true)} className={statCardCls} title="View birthdays today">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">Today's Birthdays</span>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                <Cake className="h-5 w-5" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-text-main">{birthdaysToday.length}</p>
            <p className="text-[11px] font-semibold text-purple-600 mt-1">Tap to view celebrating today</p>
          </button>
        </div>
        )}
      </div>

      {/* Karyakartas — split into Male & Female panes. Tap a name to open the
          devotees under that karyakarta. */}
      {!isDevotee && (karyakartaPanes.male.length > 0 || karyakartaPanes.female.length > 0 || karyakartaPanes.other.length > 0) && (
        <div id="kk-panes" className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:col-span-3 lg:order-6">
          {[
            { key: 'male', title: 'Male Karyakartas', rows: karyakartaPanes.male, tone: 'text-blue-600', chip: 'bg-blue-50 text-blue-600 dark:bg-blue-950' },
            { key: 'female', title: 'Female Karyakartas', rows: karyakartaPanes.female, tone: 'text-pink-600', chip: 'bg-pink-50 text-pink-600 dark:bg-pink-950' },
          ].map((pane) => (
            <div key={pane.key} className="rounded-xl border border-border-light bg-surface p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className={`flex items-center gap-2 text-base font-bold text-text-main`}>
                  <UserCheck className={`h-5 w-5 ${pane.tone}`} /> {pane.title}
                </h2>
                <span className="shrink-0 text-xs font-bold text-text-muted">{pane.rows.length} people</span>
              </div>
              {pane.rows.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-light bg-bg-base px-4 py-6 text-center text-xs font-semibold text-text-muted">None yet</p>
              ) : (
                <div className="space-y-2">
                  {pane.rows.map(({ name, count }) => (
                    <button key={name} type="button"
                      onClick={() => setActivePage('devotees', { filterPreset: { karyakarta: name } })}
                      title={`View ${count} devotee${count === 1 ? '' : 's'} under ${name}`}
                      className="group flex w-full items-center justify-between gap-3 rounded-xl border border-border-light bg-bg-base px-4 py-3 text-left transition-all hover:border-primary/40 hover:shadow-sm">
                      <span className="flex min-w-0 items-center gap-3">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${pane.chip}`}>
                          {name.trim()[0]?.toUpperCase() || '?'}
                        </span>
                        <span className="truncate text-sm font-bold text-text-main">{name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">{count}</span>
                        <ChevronRight className="h-4 w-4 text-text-muted group-hover:text-primary" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {/* Karyakartas whose gender couldn't be matched to a devotee record. */}
          {karyakartaPanes.other.length > 0 && (
            <div className="rounded-xl border border-border-light bg-surface p-5 shadow-xs lg:col-span-2">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-text-main">
                  <UserCheck className="h-5 w-5 text-text-muted" /> Other Karyakartas
                </h2>
                <span className="shrink-0 text-xs font-bold text-text-muted">{karyakartaPanes.other.length} people · gender not matched</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {karyakartaPanes.other.map(({ name, count }) => (
                  <button key={name} type="button"
                    onClick={() => setActivePage('devotees', { filterPreset: { karyakarta: name } })}
                    title={`View ${count} devotee${count === 1 ? '' : 's'} under ${name}`}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl border border-border-light bg-bg-base px-4 py-3 text-left transition-all hover:border-primary/40 hover:shadow-sm">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-500 dark:bg-slate-800">
                        {name.trim()[0]?.toUpperCase() || '?'}
                      </span>
                      <span className="truncate text-sm font-bold text-text-main">{name}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">{count}</span>
                      <ChevronRight className="h-4 w-4 text-text-muted group-hover:text-primary" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Feed preview — surfaced on Home so posts get seen */}
      <div className="lg:col-span-1 lg:order-5"><FeedPreview setActivePage={setActivePage} /></div>


      {/* Upcoming Birthdays */}
      <div className="rounded-xl border border-border-light bg-surface p-6 shadow-xs lg:col-span-3 lg:order-8">
        <div className="flex items-center justify-between mb-4 gap-3">
          <h2 className="text-base font-bold text-text-main flex items-center gap-2">
            <Cake className="h-5 w-5 text-rose-500" /> Upcoming Birthdays
          </h2>
          <button onClick={() => openDevotees('upcomingBirthdays')} className="text-xs font-bold text-[#FF862A] hover:underline shrink-0">
            View all
          </button>
        </div>
        {upcoming.length === 0 ? (
          <p className="text-sm font-semibold text-text-muted">No birthdays in the next 30 days.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 items-start">
            {upcoming.map(({ devotee, info }) => {
              const open = expandedBday === devotee.id;
              const wa = birthdayWaLink(devotee);
              return (
                <div key={devotee.id}
                  className={`rounded-xl border transition-all ${info.isToday ? 'border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10' : 'border-border-light bg-bg-base'} ${open ? 'shadow-sm' : ''}`}>
                  {/* header row (tap to expand) */}
                  <button
                    onClick={() => setExpandedBday(open ? null : devotee.id)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${info.isToday ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'}`}>
                        <Cake className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-text-main leading-snug break-words">{shortName(devotee)}</p>
                        <p className="text-[11px] text-text-muted">{birthdayDate(info)}{info.turning ? ` · turning ${info.turning}` : ''}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[11px] font-bold ${info.isToday ? 'text-rose-600 dark:text-rose-300' : 'text-rose-500 dark:text-rose-400'}`}>{birthdayLabel(info)}</span>
                      <ChevronDown className={`h-4 w-4 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
                    </div>
                  </button>

                  {/* expanded details */}
                  {open && (
                    <div className="px-3 pb-3 pt-1 border-t border-border-light space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[12px]">
                        <p className="flex items-center gap-2 text-text-muted"><Cake className="h-3.5 w-3.5 text-rose-500 shrink-0" /> {dobShort(devotee.dob)}</p>
                        <p className="flex items-center gap-2 text-text-muted"><Phone className="h-3.5 w-3.5 text-text-muted shrink-0" /> {devotee.mobile || '—'}</p>
                        {!isDevotee && devotee.address && <p className="flex items-start gap-2 text-text-muted sm:col-span-2"><MapPin className="h-3.5 w-3.5 text-text-muted shrink-0 mt-0.5" /> <span>{devotee.address}{devotee.area ? `, ${devotee.area}` : ''}</span></p>}
                        {!isDevotee && devotee.followupKaryakarta && <p className="flex items-center gap-2 text-text-muted sm:col-span-2"><User className="h-3.5 w-3.5 text-blue-500 shrink-0" /> {devotee.followupKaryakarta}</p>}
                      </div>
                      {!isDevotee && Array.isArray(devotee.tags) && devotee.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {devotee.tags.slice(0, 5).map((k) => (
                            <span key={k} style={tagChipStyle(k)} className="rounded-full px-2 py-0.5 text-[10px] font-bold">{tagLabel(k)}</span>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        {wa && (
                          <a href={wa} target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-600">
                            <MessageSquare className="h-4 w-4" /> Wish on WhatsApp
                          </a>
                        )}
                        {!isDevotee && (
                        <button onClick={() => setActivePage('devotees', { openDevoteeId: devotee.id })}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border-light bg-surface px-3.5 py-2 text-xs font-bold text-text-main hover:bg-bg-base">
                          <User className="h-4 w-4" /> View profile
                        </button>
                        )}
                        {!wa && <span className="text-[11px] font-semibold text-text-muted">No mobile on file for a WhatsApp wish.</span>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      {!isDevotee && (
      <div className="rounded-xl border border-border-light bg-surface p-6 shadow-xs lg:col-span-3 lg:order-7">
        <h2 className="text-base font-bold text-text-main mb-4">⚡ Quick Actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            onClick={() => setActivePage('devotees')}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border-light bg-bg-base p-4 text-center transition-all hover:bg-surface hover:border-primary hover:shadow-md"
          >
            <UserPlus className="h-6 w-6 text-text-main" />
            <span className="text-xs font-bold text-text-main">Devotee Directory</span>
          </button>

          <button
            onClick={() => setActivePage('followups')}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border-light bg-bg-base p-4 text-center transition-all hover:bg-surface hover:border-[#FF862A] hover:shadow-md"
          >
            <PhoneCall className="h-6 w-6 text-[#FF862A]" />
            <span className="text-xs font-bold text-text-main">Run Follow-ups</span>
          </button>

          <button
            onClick={() => setActivePage('reports')}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border-light bg-bg-base p-4 text-center transition-all hover:bg-surface hover:border-primary hover:shadow-md"
          >
            <TrendingUp className="h-6 w-6 text-emerald-600" />
            <span className="text-xs font-bold text-text-main">Reports</span>
          </button>

          <button
            onClick={() => setActivePage('ghari')}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border-light bg-bg-base p-4 text-center transition-all hover:bg-surface hover:border-primary hover:shadow-md"
          >
            <Award className="h-6 w-6 text-[#FF862A]" />
            <span className="text-xs font-bold text-text-main">Ghari Seva</span>
          </button>
        </div>
      </div>
      )}

      {/* Today's Birthdays modal */}
      {showTodayBdays && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4" onClick={() => setShowTodayBdays(false)}>
          <div className="w-full max-w-lg rounded-xl bg-surface shadow-2xl max-h-[88vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border-light p-5">
              <h2 className="text-lg font-bold text-text-main flex items-center gap-2">
                <Cake className="h-5 w-5 text-purple-600" /> Today's Birthdays
                <span className="text-sm font-bold text-purple-600">({birthdaysToday.length})</span>
              </h2>
              <button onClick={() => setShowTodayBdays(false)} className="text-text-muted hover:text-text-main"><X className="h-5 w-5" /></button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-3">
              {birthdaysToday.length === 0 ? (
                <p className="text-sm font-semibold text-text-muted text-center py-8">No devotee has a birthday today.</p>
              ) : (
                birthdaysToday.map((d) => {
                  const wa = birthdayWaLink(d);
                  return (
                    <div key={d.id} className="rounded-xl border border-purple-200 bg-purple-50/50 p-4">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600 text-white shrink-0"><Cake className="h-5 w-5" /></div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-text-main truncate">{shortName(d)}</p>
                          <p className="text-[11px] font-semibold text-purple-600">🎂 Turning {new Date().getFullYear() - new Date(d.dob).getFullYear()} today</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[12px]">
                        <p className="flex items-center gap-2 text-slate-600"><Cake className="h-3.5 w-3.5 text-purple-500 shrink-0" /> {dobShort(d.dob)}</p>
                        <p className="flex items-center gap-2 text-slate-600"><Phone className="h-3.5 w-3.5 text-text-muted shrink-0" /> {d.mobile || '—'}</p>
                        {!isDevotee && d.address && <p className="flex items-start gap-2 text-slate-600 sm:col-span-2"><MapPin className="h-3.5 w-3.5 text-text-muted shrink-0 mt-0.5" /> <span>{d.address}{d.area ? `, ${d.area}` : ''}</span></p>}
                        {!isDevotee && d.followupKaryakarta && <p className="flex items-center gap-2 text-slate-600 sm:col-span-2"><User className="h-3.5 w-3.5 text-blue-500 shrink-0" /> {d.followupKaryakarta}</p>}
                      </div>
                      {!isDevotee && Array.isArray(d.tags) && d.tags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {d.tags.slice(0, 6).map((k) => (
                            <span key={k} style={tagChipStyle(k)} className="rounded-full px-2 py-0.5 text-[10px] font-bold">{tagLabel(k)}</span>
                          ))}
                        </div>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {wa && (
                          <a href={wa} target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-600">
                            <MessageSquare className="h-4 w-4" /> Wish on WhatsApp
                          </a>
                        )}
                        {!isDevotee && (
                        <button onClick={() => { setShowTodayBdays(false); setActivePage('devotees', { openDevoteeId: d.id }); }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border-light bg-surface px-3.5 py-2 text-xs font-bold text-text-main hover:bg-bg-base">
                          <User className="h-4 w-4" /> View profile
                        </button>
                        )}
                        {!wa && <span className="text-[11px] font-semibold text-text-muted">No mobile on file for a WhatsApp wish.</span>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
