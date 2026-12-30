// ===========================================================================
// Karyakarta PROFILE — one karyakarta's full picture (male devotees only) and a
// 4K portrait share image for WhatsApp. computeKaryakartaProfile() is pure and
// shared by the on-screen card (KaryakartaProfileCard) and the poster.
//   Reach tiers (+ family counts), roles, area-wise, age-wise, reach %, priority
//   pending, birthdays this month, new (30d), data gaps. Activity (the
//   karyakarta's OWN last bhajan / shravan / reading / seva) is passed in by the
//   card, which loads it async from the live services.
// ===========================================================================
import { reachKeyOf } from '../context/ReachabilityFilter';
import { shortName } from './names';
import { isAmbrish, isSwayamSevak, isPriority } from '../components/ReachDashboard';
import { deriveAge } from '../services/devoteeSchema';

const normKey = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const isMale = (d) => String(d?.gender || '').trim().toLowerCase() === 'male';
const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
const hasMobile = (d) => !!String(d?.mobile || '').replace(/\D/g, '');

export const AGE_BANDS = [[0, 12, '0–12'], [13, 25, '13–25'], [26, 45, '26–45'], [46, 60, '46–60'], [61, 200, '60+']];

export function computeKaryakartaProfile(devotees, kkKey) {
  const all = devotees || [];
  const mine = all.filter((d) => isMale(d) && normKey(shortName(d.followupKaryakarta || '')) === kkKey);
  const name = mine.length ? shortName(mine[0].followupKaryakarta) : kkKey;

  const buckets = { regular: new Set(), sadbhav: new Set(), darshan: new Set(), all: new Set(), exDarshan: new Set() };
  const bn = { regular: 0, sadbhav: 0, darshan: 0, all: 0, exDarshan: 0 };
  const areas = new Map();
  const ages = new Map(AGE_BANDS.map(([, , l]) => [l, 0]));
  let ambrish = 0, karyakarta = 0, swayam = 0, priority = 0, bdayMonth = 0, new30 = 0, missingMobile = 0, untagged = 0;
  const now = Date.now(), thisMonth = new Date().getMonth();

  for (const d of mine) {
    const fk = d.familyId || d.id;
    const k = reachKeyOf(d);
    const add = (b) => { bn[b]++; buckets[b].add(fk); };
    if (k === 'reach-active') add('regular');
    else if (k === 'reach-moderate' || k === 'reach-50') add('sadbhav');
    else if (k === 'reach-unknown') add('darshan');
    else untagged++;
    add('all');
    if (k !== 'reach-unknown') add('exDarshan'); // everyone except darshan-only

    if (isAmbrish(d)) ambrish++;
    if ((d.tags || []).includes('karyakarta')) karyakarta++;
    if (isSwayamSevak(d)) swayam++;
    if (isPriority(d)) priority++;

    const area = String(d.area || '').trim() || '—';
    areas.set(area, (areas.get(area) || 0) + 1);

    const age = deriveAge(d.dob);
    if (age !== '' && age != null) {
      const band = AGE_BANDS.find(([lo, hi]) => age >= lo && age <= hi);
      if (band) ages.set(band[2], ages.get(band[2]) + 1);
    }
    if (d.dob) { const mo = new Date(d.dob).getMonth(); if (!isNaN(mo) && mo === thisMonth) bdayMonth++; }
    const t = Date.parse(d.createdOn || ''); if (!isNaN(t) && now - t <= 30 * 864e5) new30++;
    if (!hasMobile(d)) missingMobile++;
  }

  const B = (b) => ({ n: bn[b], f: buckets[b].size });
  const counted = bn.regular + bn.sadbhav;
  const reachPct = counted ? Math.round((bn.regular / counted) * 100) : 0;

  // The karyakarta's OWN devotee id (for activity): prefer the mobile their
  // devotees list under followupKaryakartaMobile, else a name match.
  const ownMob = last10((mine.find((d) => d.followupKaryakartaMobile) || {}).followupKaryakartaMobile);
  let own = ownMob ? all.find((d) => last10(d.mobile) === ownMob) : null;
  if (!own) own = all.find((d) => normKey(shortName(d.name)) === kkKey);

  return {
    key: kkKey,
    name,
    area: areas.size ? [...areas.entries()].sort((a, b) => b[1] - a[1])[0][0] : '',
    regular: B('regular'), sadbhav: B('sadbhav'), darshan: B('darshan'), all: B('all'), exDarshan: B('exDarshan'),
    families: buckets.all.size,
    roles: { ambrish, karyakarta, swayam },
    areas: [...areas.entries()].sort((a, b) => b[1] - a[1]).map(([name2, n]) => ({ name: name2, n })),
    ages: AGE_BANDS.map(([, , l]) => ({ band: l, n: ages.get(l) || 0 })),
    reachPct, priority, bdayMonth, new30,
    gaps: { missingMobile, untagged },
    ownId: own ? own.id : '',
    ownName: own ? shortName(own.name) : name,
  };
}

// ── Poster ──────────────────────────────────────────────────────────────────
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const trunc = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const nf = (n) => Number(n || 0).toLocaleString('en-IN');

const C = {
  page: '#F4F5F7', card: '#FFFFFF', line: '#E6E8EC', zebra: '#FAFBFC',
  ink: '#101828', sub: '#475467', mut: '#98A2B3',
  accent: '#EA580C', hA: '#F8A01C', hB: '#E2470B',
  reg: '#059669', sad: '#D97706', dar: '#64748B',
  blue: '#2563EB', vio: '#7C3AED', pink: '#DB2777',
};
const FONT = `'Inter','Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif`;
const W = 1200, PAD = 48;

// Flat-premium stat tile: hairline card, accent bar, muted label, big number.
function tile(x, y, w, h, { label, value, sub, color, big }) {
  const c = color || C.ink;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${C.card}"/>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;
  s += `<rect x="${x + 26}" y="${y + 24}" width="30" height="6" rx="3" fill="${c}"/>`;
  s += `<text x="${x + 26}" y="${y + (big ? 76 : 62)}" font-size="${big ? 25 : 22}" font-weight="600" fill="${C.mut}">${esc(label)}</text>`;
  s += `<text x="${x + 25}" y="${y + (big ? 176 : 128)}" font-size="${big ? 118 : 64}" font-weight="800" fill="${c}">${esc(value)}</text>`;
  if (sub) s += `<text x="${x + 26}" y="${y + h - 28}" font-size="23" font-weight="600" fill="${C.mut}">${esc(sub)}</text>`;
  return s;
}

const MT_ROW = 52, MT_HEAD = 74, MT_PAD = 16;
const tableHeight = (rows) => MT_HEAD + Math.max(1, rows.length) * MT_ROW + MT_PAD;

function miniTable(x, y, w, title, rows, color) {
  const h = tableHeight(rows);
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${C.card}"/>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;
  s += `<rect x="${x + 28}" y="${y + 28}" width="6" height="26" rx="3" fill="${color}"/>`;
  s += `<text x="${x + 44}" y="${y + 50}" font-size="26" font-weight="800" fill="${C.ink}">${esc(title)}</text>`;
  let ry = y + MT_HEAD;
  (rows.length ? rows : [{ name: '—', n: 0 }]).forEach((r, i) => {
    if (i > 0) s += `<line x1="${x + 26}" y1="${ry}" x2="${x + w - 26}" y2="${ry}" stroke="${C.line}" stroke-width="1.3"/>`;
    s += `<text x="${x + 28}" y="${ry + 35}" font-size="26" font-weight="600" fill="${C.sub}">${esc(trunc(r.name || r.band, 22))}</text>`;
    s += `<text x="${x + w - 28}" y="${ry + 35}" font-size="27" font-weight="800" fill="${color}" text-anchor="end">${nf(r.n)}</text>`;
    ry += MT_ROW;
  });
  return { svg: s, h };
}

function fmtDate(d) {
  if (!d) return '—';
  const t = new Date(d); if (isNaN(t)) return String(d);
  return t.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function buildProfileSVG(p, meta) {
  const act = (meta && meta.activity) || {};
  const left = PAD, w = W - 2 * PAD;
  // Measure variable blocks first
  const areaRows = p.areas.slice(0, 8);
  const ageRows = p.ages.filter((a) => a.n > 0);
  const colW = (w - 24) / 2;
  const tablesH = Math.max(tableHeight(areaRows), tableHeight(ageRows));

  const HEAD = 300, HERO = 240, G = 24, TILE = 182, ROLE = 150, EXTRA = 150, ACT = 300, FOOT = 70;
  const H = PAD + HEAD + G + HERO + G + (TILE * 2 + G) + G + ROLE + G + EXTRA + G + tablesH + G + ACT + FOOT + PAD;

  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">`;
  s += `<defs><linearGradient id="band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.hA}"/><stop offset="0.55" stop-color="${C.hB}"/><stop offset="1" stop-color="#C73D06"/></linearGradient>`;
  s += `<radialGradient id="glow" cx="0.78" cy="0.12" r="0.9"><stop offset="0" stop-color="#fff" stop-opacity="0.26"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  s += `<linearGradient id="hero" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#10B981"/><stop offset="1" stop-color="#047857"/></linearGradient>`;
  s += `<clipPath id="bandclip"><rect x="${left}" y="${PAD}" width="${w}" height="${HEAD}" rx="36"/></clipPath></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${C.page}"/>`;

  // Header band
  let y = PAD;
  s += `<rect x="${left}" y="${y}" width="${w}" height="${HEAD}" rx="36" fill="url(#band)"/>`;
  s += `<g clip-path="url(#bandclip)"><rect x="${left}" y="${y}" width="${w}" height="${HEAD}" fill="url(#glow)"/>`;
  s += `<circle cx="${left + w - 120}" cy="${y + HEAD - 30}" r="230" fill="#ffffff" opacity="0.07"/>`;
  s += `<circle cx="${left + 120}" cy="${y + HEAD + 40}" r="190" fill="#000000" opacity="0.05"/></g>`;
  s += `<text x="${left + 52}" y="${y + 80}" font-size="25" font-weight="700" fill="#fff" opacity="0.92" letter-spacing="4">AKSHAR CONNECT · KARYAKARTA PROFILE</text>`;
  s += `<text x="${left + 50}" y="${y + 166}" font-size="74" font-weight="800" fill="#fff">${esc(trunc(p.name, 22))}</text>`;
  const chips = [p.area && ('Area: ' + p.area), 'Male · Regular + Sadbhav', meta && meta.date].filter(Boolean);
  s += `<text x="${left + 52}" y="${y + 216}" font-size="27" font-weight="500" fill="#fff" opacity="0.92">${esc(chips.join('  ·  '))}</text>`;
  s += `<text x="${left + 52}" y="${y + 260}" font-size="26" font-weight="700" fill="#fff" opacity="0.95">${nf(p.exDarshan.n)} devotees · ${nf(p.families)} families · ${p.reachPct}% Regular</text>`;
  y += HEAD + G;

  // HERO — Regular male + families
  s += `<rect x="${left}" y="${y}" width="${w}" height="${HERO}" rx="28" fill="url(#hero)"/>`;
  s += `<text x="${left + 46}" y="${y + 64}" font-size="27" font-weight="700" letter-spacing="2" fill="#fff" opacity="0.9">REGULAR MALE DEVOTEES</text>`;
  s += `<text x="${left + 42}" y="${y + 190}" font-size="140" font-weight="800" fill="#fff">${nf(p.regular.n)}</text>`;
  s += `<text x="${left + w - 46}" y="${y + 150}" font-size="78" font-weight="800" fill="#fff" text-anchor="end">${nf(p.regular.f)}</text>`;
  s += `<text x="${left + w - 46}" y="${y + 192}" font-size="27" font-weight="600" fill="#fff" opacity="0.9" text-anchor="end">families</text>`;
  y += HERO + G;

  // Reach tiles 2x2 (+ totals)
  const tw = (w - G) / 2;
  const reachTiles = [
    { label: 'Sadbhav male', value: nf(p.sadbhav.n), sub: nf(p.sadbhav.f) + ' families', color: C.sad },
    { label: 'Darshan only male', value: nf(p.darshan.n), sub: nf(p.darshan.f) + ' families', color: C.dar },
    { label: 'Total male', value: nf(p.all.n), sub: nf(p.all.f) + ' families', color: C.ink },
    { label: 'Total excl. Darshan', value: nf(p.exDarshan.n), sub: nf(p.exDarshan.f) + ' families', color: C.accent },
  ];
  reachTiles.forEach((t, i) => { const tx = left + (i % 2) * (tw + G), ty = y + Math.floor(i / 2) * (TILE + G); s += tile(tx, ty, tw, TILE, t); });
  y += TILE * 2 + G + G;

  // Roles row
  const r3 = (w - 2 * G) / 3;
  [['Ambrish', p.roles.ambrish, C.vio], ['Karyakarta', p.roles.karyakarta, C.accent], ['Swayam Sevak', p.roles.swayam, C.blue]]
    .forEach(([l, v, c], i) => { s += tile(left + i * (r3 + G), y, r3, ROLE, { label: l, value: nf(v), color: c }); });
  y += ROLE + G;

  // Extras row
  const e4 = (w - 3 * G) / 4;
  [['Reach % (Reg)', p.reachPct + '%', C.reg], ['Priority pending', p.priority, C.pink],
   ['Birthdays (mo)', p.bdayMonth, C.accent], ['New (30d)', p.new30, C.blue]]
    .forEach(([l, v, c], i) => { s += tile(left + i * (e4 + G), y, e4, EXTRA, { label: l, value: typeof v === 'number' ? nf(v) : v, color: c }); });
  y += EXTRA + G;

  // Area + Age tables
  s += miniTable(left, y, colW, 'Area-wise', areaRows, C.blue).svg;
  s += miniTable(left + colW + 24, y, colW, 'Age-wise', ageRows, C.vio).svg;
  y += tablesH + G;

  // Activity
  s += `<rect x="${left}" y="${y}" width="${w}" height="${ACT}" rx="22" fill="${C.card}"/>`;
  s += `<rect x="${left}" y="${y}" width="${w}" height="${ACT}" rx="22" fill="none" stroke="${C.line}" stroke-width="1.5"/>`;
  s += `<rect x="${left + 28}" y="${y + 28}" width="6" height="26" rx="3" fill="${C.accent}"/>`;
  s += `<text x="${left + 44}" y="${y + 50}" font-size="26" font-weight="800" fill="${C.ink}">${esc(p.ownName)}'s activity</text>`;
  const acts = [
    ['Last Bhajan', act.bhajan ? fmtDate(act.bhajan) : '—'],
    ['Last Shravan', act.shravan ? fmtDate(act.shravan) : '—'],
    ['Last Reading', act.reading ? fmtDate(act.reading) : '—'],
    ['Last Seva', act.seva ? (fmtDate(act.seva.date) + (act.seva.where ? ' · ' + act.seva.where : '')) : '—'],
  ];
  let ay = y + 104;
  acts.forEach(([l, v], i) => {
    if (i > 0) s += `<line x1="${left + 26}" y1="${ay - 34}" x2="${left + w - 26}" y2="${ay - 34}" stroke="${C.line}" stroke-width="1.3"/>`;
    s += `<text x="${left + 28}" y="${ay}" font-size="26" font-weight="600" fill="${C.sub}">${esc(l)}</text>`;
    s += `<text x="${left + w - 28}" y="${ay}" font-size="26" font-weight="800" fill="${C.ink}" text-anchor="end">${esc(trunc(v, 34))}</text>`;
    ay += 50;
  });
  y += ACT;

  s += `<text x="${W / 2}" y="${y + 44}" font-size="24" font-weight="600" fill="${C.mut}" text-anchor="middle">Akshar Connect · Jai Swaminarayan</text>`;
  s += `</svg>`;
  return { svg: s, W, H };
}

function svgToPngBlob(svg, w, h) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = C.page; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        canvas.toBlob((bl) => (bl ? resolve(bl) : reject(new Error('Could not encode PNG'))), 'image/png');
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not render the image')); };
    img.src = url;
  });
}

export async function downloadKaryakartaProfileImage(profile, meta) {
  if (!profile) throw new Error('No karyakarta selected.');
  const { svg, W: w, H: h } = buildProfileSVG(profile, meta || {});
  const blob = await svgToPngBlob(svg, w, h);
  const stamp = (meta && meta.date ? meta.date : new Date().toISOString().slice(0, 10)).replace(/[^\dA-Za-z]+/g, '-');
  const name = `${(profile.name || 'Karyakarta').replace(/[^\dA-Za-z]+/g, '_')}_profile_${stamp}.png`;
  try {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `${profile.name} — Karyakarta profile` });
      return 'shared';
    }
  } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}
