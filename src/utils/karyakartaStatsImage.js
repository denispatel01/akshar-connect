// ===========================================================================
// Karyakarta stats — per-karyakarta devotee & family counts, split into two
// sections (Yuvako / Balako), plus ONE portrait share image (4K-friendly) for
// sending on WhatsApp.
// ---------------------------------------------------------------------------
// computeKaryakartaStats() is the single source of truth shared by the on-screen
// dashboard (KaryakartaStatsPage) and the poster below, so the numbers always
// match. Counts only MALE Regular + Sadbhav devotees (Female, Darshan-only and
// untagged excluded). Sadbhav = 75% + 50% combined.
//
// Sections:
//   • Balako  — bal-sabha karyakartas. Whole-karyakarta ones (BAL_KARYAKARTAS,
//     e.g. Tarak Makwana) put ALL their devotees here; split ones
//     (SPLIT_KARYAKARTAS, e.g. Ankit Modi) put only their Bal devotees here.
//   • Yuvako  — everyone else (and the non-Bal part of split karyakartas).
// "Bal" = tagged `bal-sabha` OR yuvakType = Bal.
// ===========================================================================
import { reachKeyOf } from '../context/ReachabilityFilter';
import { shortName } from './names';

const REGULAR_KEY = 'reach-active';
const SADBHAV_KEYS = new Set(['reach-moderate', 'reach-50']);

const normKey = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

const isBal = (d) =>
  (d?.tags || []).includes('bal-sabha') || String(d?.yuvakType || '').trim().toLowerCase() === 'bal';

// Keyed by the karyakarta's short "First Last" name (lower-cased). Easy to extend.
const BAL_KARYAKARTAS = new Set(['tarak makwana']);   // whole karyakarta → Balako
const SPLIT_KARYAKARTAS = new Set(['ankit modi']);    // Bal devotees → Balako, rest → Yuvako

function sectionFor(d, sk) {
  if (BAL_KARYAKARTAS.has(sk)) return 'balako';
  if (SPLIT_KARYAKARTAS.has(sk)) return isBal(d) ? 'balako' : 'yuvako';
  return 'yuvako';
}

export function computeKaryakartaStats(devotees) {
  const maps = { yuvako: new Map(), balako: new Map() };       // section -> Map(sk -> entry)
  const secFams = { yuvako: new Set(), balako: new Set() };
  const secTot = { yuvako: { regular: 0, sadbhav: 0 }, balako: { regular: 0, sadbhav: 0 } };
  const grand = { regular: 0, sadbhav: 0, fams: new Set(), kks: new Set() };

  for (const d of devotees || []) {
    if (String(d.gender || '').trim().toLowerCase() !== 'male') continue; // male only
    const key = reachKeyOf(d);
    const isRegular = key === REGULAR_KEY;
    const isSadbhav = SADBHAV_KEYS.has(key);
    if (!isRegular && !isSadbhav) continue; // skip Darshan-only & untagged

    const raw = String(d.followupKaryakarta || '').trim();
    let sk, name, unassigned = false;
    if (!raw) { sk = '__unassigned__'; name = 'Unassigned'; unassigned = true; }
    else { sk = normKey(shortName(raw)); name = shortName(raw); }

    const section = unassigned ? 'yuvako' : sectionFor(d, sk);
    const m = maps[section];
    if (!m.has(sk)) m.set(sk, { name, unassigned, regular: 0, sadbhav: 0, fams: new Set() });
    const e = m.get(sk);
    const famKey = d.familyId || d.id;
    if (isRegular) { e.regular++; secTot[section].regular++; grand.regular++; }
    else { e.sadbhav++; secTot[section].sadbhav++; grand.sadbhav++; }
    e.fams.add(famKey); secFams[section].add(famKey); grand.fams.add(famKey);
    if (!unassigned) grand.kks.add(sk);
  }

  const mkRows = (m) => [...m.values()].map((e) => ({
    name: e.name, unassigned: e.unassigned,
    regular: e.regular, sadbhav: e.sadbhav, total: e.regular + e.sadbhav, families: e.fams.size,
  })).sort((a, b) => (a.unassigned !== b.unassigned
    ? (a.unassigned ? 1 : -1)
    : (b.total - a.total || b.families - a.families || a.name.localeCompare(b.name))));

  const section = (key, label, m) => {
    const t = secTot[key];
    return { key, label, rows: mkRows(m), subtotal: { regular: t.regular, sadbhav: t.sadbhav, total: t.regular + t.sadbhav, families: secFams[key].size } };
  };

  const sections = [section('yuvako', 'Yuvako', maps.yuvako), section('balako', 'Balako', maps.balako)]
    .filter((s) => s.rows.length);

  return {
    sections,
    totals: {
      karyakartas: grand.kks.size,
      regular: grand.regular,
      sadbhav: grand.sadbhav,
      total: grand.regular + grand.sadbhav,
      families: grand.fams.size,
    },
  };
}

// ── Poster ────────────────────────────────────────────────────────────────
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const trunc = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const nf = (n) => Number(n || 0).toLocaleString('en-IN');

const T = {
  page: '#F4F5F7', card: '#FFFFFF', line: '#E6E8EC', zebra: '#FAFBFC',
  ink: '#101828', sub: '#475467', mut: '#98A2B3',
  reg: '#059669', regSoft: '#E7F6EE',
  sad: '#D97706', sadSoft: '#FDF1DF',
  tot: '#EA580C', totSoft: '#FEEAD9',
  fam: '#7C3AED', famSoft: '#F1EAFD',
  hA: '#F8A01C', hB: '#E2470B',
  yuvako: '#EA580C', yuvakoSoft: '#FEEAD9',
  balako: '#2563EB', balakoSoft: '#E7EEFE',
};

const FONT = `'Inter','Segoe UI',system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif`;
const W = 1200, PAD = 48;
const RIGHT = W - PAD, COLW = 128;
const numLeft = RIGHT - COLW * 4;
const cR = (i) => numLeft + COLW * (i + 1) - 18;   // right edge of a value column
const cC = (i) => numLeft + COLW * i + COLW / 2;    // centre of a column (for headers)
const COLS = [['Regular', T.reg], ['Sadbhav', T.sad], ['Total', T.tot], ['Families', T.fam]];

function colHeader(x, w, y, h) {
  let s = `<text x="${x + 60}" y="${y + h * 0.66}" font-size="21" font-weight="700" letter-spacing="1.5" fill="${T.mut}">KARYAKARTA</text>`;
  COLS.forEach(([l, c], i) => {
    s += `<text x="${cC(i)}" y="${y + h * 0.66}" font-size="20" font-weight="700" letter-spacing="1" fill="${c}" text-anchor="middle">${l.toUpperCase()}</text>`;
  });
  s += `<line x1="${x + 36}" y1="${y + h}" x2="${x + w - 36}" y2="${y + h}" stroke="${T.line}" stroke-width="1.5"/>`;
  return s;
}

function valueCells(cy, fs, vals) {
  return vals.map(([v, c, w], ci) => `<text x="${cR(ci)}" y="${cy + fs * 0.34}" font-size="${fs + (ci === 2 ? 2 : 0)}" font-weight="${w}" fill="${c}" text-anchor="end">${nf(v)}</text>`).join('');
}

function drawSection(y, sec, rowH) {
  const left = PAD, w = W - 2 * PAD;
  const SECH = 96, THEAD = 52, SUB = 80;
  const nRows = sec.rows.length;
  const cardH = SECH + THEAD + nRows * rowH + SUB;
  const acc = sec.key === 'balako' ? T.balako : T.yuvako;
  const accSoft = sec.key === 'balako' ? T.balakoSoft : T.yuvakoSoft;

  // Card + rounded clip (so the subtotal fill keeps the rounded bottom)
  let s = `<clipPath id="card_${sec.key}"><rect x="${left}" y="${y}" width="${w}" height="${cardH}" rx="28"/></clipPath>`;
  s += `<rect x="${left}" y="${y}" width="${w}" height="${cardH}" rx="28" fill="${T.card}"/>`;

  // Section header — accent bar + label + meta
  s += `<rect x="${left + 36}" y="${y + 30}" width="8" height="${SECH - 48}" rx="4" fill="${acc}"/>`;
  s += `<text x="${left + 62}" y="${y + 55}" font-size="40" font-weight="800" fill="${T.ink}">${esc(sec.label)}</text>`;
  s += `<text x="${left + 64}" y="${y + 85}" font-size="23" font-weight="500" fill="${T.mut}">${nf(sec.rows.filter((r) => !r.unassigned).length)} karyakarta · ${nf(sec.subtotal.total)} devotees · ${nf(sec.subtotal.families)} families</text>`;

  // Column header
  const thY = y + SECH;
  s += colHeader(left, w, thY, THEAD);

  // Rows
  let ry = thY + THEAD;
  const fs = rowH >= 72 ? 32 : rowH >= 58 ? 29 : 26;
  const maxCh = Math.max(12, Math.floor((numLeft - (left + 100) - 16) / (fs * 0.54)));
  sec.rows.forEach((r, i) => {
    const cy = ry + rowH / 2;
    if (i % 2 === 1) s += `<g clip-path="url(#card_${sec.key})"><rect x="${left}" y="${ry}" width="${w}" height="${rowH}" fill="${T.zebra}"/></g>`;
    const chip = Math.min(42, rowH * 0.58), chx = left + 36, chy = cy - chip / 2;
    s += `<rect x="${chx}" y="${chy}" width="${chip}" height="${chip}" rx="11" fill="${r.unassigned ? '#EEF0F3' : accSoft}"/>`;
    s += `<text x="${chx + chip / 2}" y="${cy + fs * 0.30}" font-size="${fs * 0.64}" font-weight="800" fill="${r.unassigned ? T.mut : acc}" text-anchor="middle">${r.unassigned ? '—' : i + 1}</text>`;
    s += `<text x="${chx + chip + 18}" y="${cy + fs * 0.34}" font-size="${fs}" font-weight="700" fill="${r.unassigned ? T.sub : T.ink}">${esc(trunc(r.name, maxCh))}</text>`;
    s += valueCells(cy, fs, [[r.regular, T.reg, 700], [r.sadbhav, T.sad, 700], [r.total, T.tot, 800], [r.families, T.fam, 700]]);
    ry += rowH;
  });

  // Subtotal row (accent tint, clipped to rounded bottom)
  s += `<g clip-path="url(#card_${sec.key})"><rect x="${left}" y="${ry}" width="${w}" height="${SUB}" fill="${accSoft}"/></g>`;
  const gy = ry + SUB / 2;
  s += `<text x="${left + 54}" y="${gy + 11}" font-size="29" font-weight="800" fill="${acc}">${esc(sec.label)} total</text>`;
  s += valueCells(gy, 31, [[sec.subtotal.regular, T.reg, 800], [sec.subtotal.sadbhav, T.sad, 800], [sec.subtotal.total, T.tot, 800], [sec.subtotal.families, T.fam, 800]]);

  // Hairline border on top of everything
  s += `<rect x="${left}" y="${y}" width="${w}" height="${cardH}" rx="28" fill="none" stroke="${T.line}" stroke-width="1.5"/>`;
  return { svg: s, bottom: y + cardH };
}

function buildSVG(stats, meta) {
  const { sections, totals } = stats;
  const totalRows = sections.reduce((n, s) => n + s.rows.length, 0) || 1;
  const nSec = sections.length;
  const HEAD = 300, KPI = 168, FOOT = 92, SGAP = 28, GAP = 28;
  const SECTION_CHROME = 96 + 52 + 80; // SECH + THEAD + SUB
  const chrome = PAD + HEAD + GAP + KPI + GAP + nSec * (SECTION_CHROME + SGAP) + FOOT + PAD;
  let rowH = 78;
  if (totalRows * rowH > 4096 - chrome) rowH = Math.max(44, Math.floor((4096 - chrome) / totalRows));
  const bodyH = totalRows * rowH;
  const H = chrome + bodyH;

  const bx = PAD, bw = W - 2 * PAD, by = PAD, bh = HEAD;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">`;
  s += `<defs><linearGradient id="band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${T.hA}"/><stop offset="0.55" stop-color="${T.hB}"/><stop offset="1" stop-color="#C73D06"/></linearGradient>`;
  s += `<radialGradient id="glow" cx="0.78" cy="0.12" r="0.9"><stop offset="0" stop-color="#ffffff" stop-opacity="0.26"/><stop offset="0.55" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`;
  s += `<clipPath id="bandclip"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="36"/></clipPath></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${T.page}"/>`;

  // Header band
  s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="36" fill="url(#band)"/>`;
  s += `<g clip-path="url(#bandclip)"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="url(#glow)"/>`;
  s += `<circle cx="${bx + bw - 120}" cy="${by + bh - 30}" r="230" fill="#ffffff" opacity="0.07"/>`;
  s += `<circle cx="${bx + 120}" cy="${by + bh + 40}" r="190" fill="#000000" opacity="0.05"/></g>`;
  s += `<text x="${bx + 52}" y="${by + 84}" font-size="25" font-weight="700" fill="#fff" opacity="0.92" letter-spacing="4">AKSHAR CONNECT · KARYAKARTA REPORT</text>`;
  s += `<text x="${bx + 50}" y="${by + 174}" font-size="72" font-weight="800" fill="#fff">Devotees &amp; Families</text>`;
  s += `<text x="${bx + 52}" y="${by + 228}" font-size="27" font-weight="500" fill="#fff" opacity="0.92">Male · Regular + Sadbhav · Yuvako &amp; Balako${meta && meta.date ? '  ·  ' + esc(meta.date) : ''}</text>`;

  // KPI strip
  const ky = by + bh + GAP;
  const stat = [
    ['Karyakartas', nf(totals.karyakartas), T.ink],
    ['Devotees', nf(totals.total), T.tot],
    ['Families', nf(totals.families), T.fam],
    ['Regular', nf(totals.regular), T.reg],
    ['Sadbhav', nf(totals.sadbhav), T.sad],
  ];
  s += `<rect x="${bx}" y="${ky}" width="${bw}" height="${KPI}" rx="28" fill="${T.card}"/>`;
  s += `<rect x="${bx}" y="${ky}" width="${bw}" height="${KPI}" rx="28" fill="none" stroke="${T.line}" stroke-width="1.5"/>`;
  const cellW = bw / stat.length;
  stat.forEach(([l, v, c], i) => {
    const cx = bx + cellW * i + cellW / 2;
    if (i > 0) s += `<line x1="${bx + cellW * i}" y1="${ky + 32}" x2="${bx + cellW * i}" y2="${ky + KPI - 32}" stroke="${T.line}" stroke-width="1.5"/>`;
    s += `<text x="${cx}" y="${ky + 96}" font-size="58" font-weight="800" fill="${c}" text-anchor="middle">${v}</text>`;
    s += `<text x="${cx}" y="${ky + 134}" font-size="22" font-weight="600" letter-spacing="0.5" fill="${T.mut}" text-anchor="middle">${esc(l.toUpperCase())}</text>`;
  });

  // Sections
  let y = ky + KPI + GAP;
  sections.forEach((sec) => { const r = drawSection(y, sec, rowH); s += r.svg; y = r.bottom + SGAP; });

  // Footer
  s += `<text x="${W / 2}" y="${y + 40}" font-size="24" font-weight="600" fill="${T.mut}" text-anchor="middle">Akshar Connect · Jai Swaminarayan</text>`;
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
        ctx.fillStyle = T.page; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        canvas.toBlob((bl) => (bl ? resolve(bl) : reject(new Error('Could not encode PNG'))), 'image/png');
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not render the image')); };
    img.src = url;
  });
}

// Build the poster from already-computed stats and hand it over: native share
// sheet on a phone (send on WhatsApp / save), download on desktop.
// Returns 'shared' | 'downloaded' | 'cancelled'.
export async function downloadKaryakartaStatsImage(stats, meta) {
  if (!stats || !stats.sections || !stats.sections.length) throw new Error('No Regular or Sadbhav devotees to report yet.');
  const { svg, W: w, H: h } = buildSVG(stats, meta);
  const blob = await svgToPngBlob(svg, w, h);
  const stamp = (meta && meta.date ? meta.date : new Date().toISOString().slice(0, 10)).replace(/[^\dA-Za-z]+/g, '-');
  const name = `Karyakarta_Counts_${stamp}.png`;

  try {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Karyakarta — Devotee & Family counts' });
      return 'shared';
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancelled';
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}
