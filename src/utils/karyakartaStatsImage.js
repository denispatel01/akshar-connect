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
  page: '#FFF8EE', card: '#FFFFFF', line: '#F0E2CC', ink: '#2B1E0D', mut: '#9C7E52',
  accent: '#C2510A', hA: '#FBBF24', hB: '#EA580C', soft: '#FDEFD8',
  reg: '#059669', sad: '#D97706', fam: '#7C3AED', even: '#FFFBF4',
  // section accents
  yuvako: '#C2510A', balako: '#2563EB', yuvakoSoft: '#FDEFD8', balakoSoft: '#E8F0FE',
};

const W = 1200, PAD = 44;
const numLeft = 636;
const colW = (W - PAD - numLeft) / 4;
const cR = (i) => numLeft + colW * (i + 1) - 14;   // right edge of a value column
const cC = (i) => numLeft + colW * i + colW / 2;    // centre of a column (for headers)

function headerRow(x, w, y, h) {
  const thY = y + h * 0.62;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${T.soft}"/>`;
  s += `<text x="${x + 40}" y="${thY}" font-size="27" font-weight="800" fill="${T.ink}">Karyakarta</text>`;
  [['Regular', T.reg], ['Sadbhav', T.sad], ['Total', T.ink], ['Families', T.fam]].forEach(([l, c], i) => {
    s += `<text x="${cC(i)}" y="${thY}" font-size="25" font-weight="800" fill="${c}" text-anchor="middle">${l}</text>`;
  });
  return s;
}

function valueCells(cy, fs, vals) {
  return vals.map(([v, c, w], ci) => `<text x="${cR(ci)}" y="${cy + fs * 0.34}" font-size="${fs + (ci === 2 ? 3 : 0)}" font-weight="${w}" fill="${c}" text-anchor="end">${nf(v)}</text>`).join('');
}

function drawSection(y, sec, rowH) {
  const left = PAD, right = W - PAD, w = W - 2 * PAD;
  const SECH = 76, THEAD = 60, SGRAND = 80;
  const nRows = sec.rows.length;
  const cardH = SECH + THEAD + nRows * rowH + SGRAND;
  const acc = sec.key === 'balako' ? T.balako : T.yuvako;
  const accSoft = sec.key === 'balako' ? T.balakoSoft : T.yuvakoSoft;

  let s = `<rect x="${left}" y="${y}" width="${w}" height="${cardH}" rx="30" fill="${T.card}"/>`;
  s += `<rect x="${left}" y="${y}" width="${w}" height="${cardH}" rx="30" fill="none" stroke="${T.line}" stroke-width="2"/>`;
  // Section header band
  s += `<clipPath id="sc_${sec.key}"><rect x="${left}" y="${y}" width="${w}" height="${SECH}" rx="30"/></clipPath>`;
  s += `<g clip-path="url(#sc_${sec.key})"><rect x="${left}" y="${y}" width="${w}" height="${SECH}" fill="${accSoft}"/><rect x="${left}" y="${y}" width="10" height="${SECH}" fill="${acc}"/></g>`;
  s += `<text x="${left + 40}" y="${y + SECH * 0.46}" font-size="38" font-weight="800" fill="${acc}">${esc(sec.label)}</text>`;
  s += `<text x="${left + 40}" y="${y + SECH * 0.82}" font-size="24" font-weight="600" fill="${T.mut}">${nf(sec.rows.filter((r) => !r.unassigned).length)} karyakarta · ${nf(sec.subtotal.total)} devotees · ${nf(sec.subtotal.families)} families</text>`;
  // Column header
  const thY = y + SECH;
  s += headerRow(left, w, thY, THEAD);
  // Rows
  let ry = thY + THEAD;
  const fs = rowH >= 74 ? 34 : rowH >= 60 ? 31 : 27;
  const maxCh = Math.max(12, Math.floor((numLeft - (left + 84) - 16) / (fs * 0.56)));
  sec.rows.forEach((r, i) => {
    const cy = ry + rowH / 2;
    if (i % 2 === 1) s += `<rect x="${left + 2}" y="${ry}" width="${w - 4}" height="${rowH}" fill="${T.even}"/>`;
    if (i > 0) s += `<line x1="${left + 24}" y1="${ry}" x2="${right - 24}" y2="${ry}" stroke="${T.line}" stroke-width="1.4"/>`;
    s += `<circle cx="${left + 44}" cy="${cy}" r="${Math.min(21, rowH * 0.3)}" fill="${r.unassigned ? '#ECECEC' : accSoft}"/>`;
    s += `<text x="${left + 44}" y="${cy + fs * 0.32}" font-size="${fs * 0.72}" font-weight="800" fill="${r.unassigned ? T.mut : acc}" text-anchor="middle">${r.unassigned ? '—' : i + 1}</text>`;
    s += `<text x="${left + 84}" y="${cy + fs * 0.34}" font-size="${fs}" font-weight="700" fill="${T.ink}">${esc(trunc(r.name, maxCh))}</text>`;
    s += valueCells(cy, fs, [[r.regular, T.reg, 700], [r.sadbhav, T.sad, 700], [r.total, T.accent, 800], [r.families, T.fam, 700]]);
    ry += rowH;
  });
  // Section total
  s += `<rect x="${left}" y="${ry}" width="${w}" height="${SGRAND}" fill="${accSoft}"/>`;
  const gy = ry + SGRAND * 0.62;
  s += `<text x="${left + 84}" y="${gy}" font-size="31" font-weight="800" fill="${acc}">${esc(sec.label)} total</text>`;
  s += valueCells(ry + SGRAND / 2, 34, [[sec.subtotal.regular, T.reg, 800], [sec.subtotal.sadbhav, T.sad, 800], [sec.subtotal.total, T.accent, 800], [sec.subtotal.families, T.fam, 800]]).replace(/font-size="34"/g, 'font-size="33"');
  return { svg: s, bottom: y + cardH };
}

function buildSVG(stats, meta) {
  const { sections, totals } = stats;
  const totalRows = sections.reduce((n, s) => n + s.rows.length, 0) || 1;
  const nSec = sections.length;
  const HEAD = 360, FOOT = 70, SECTION_CHROME = 76 + 60 + 80, SGAP = 28;
  const chrome = PAD + HEAD + 24 + nSec * (SECTION_CHROME + SGAP) + FOOT + PAD;
  let rowH = 82;
  if (totalRows * rowH > 4096 - chrome) rowH = Math.max(44, Math.floor((4096 - chrome) / totalRows));
  const bodyH = totalRows * rowH;
  const H = chrome + bodyH;

  const bx = PAD, bw = W - 2 * PAD, by = PAD, bh = HEAD;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Segoe UI','Helvetica Neue',Arial,sans-serif">`;
  s += `<defs><linearGradient id="band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${T.hA}"/><stop offset="1" stop-color="${T.hB}"/></linearGradient>`;
  s += `<radialGradient id="blob" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${T.page}"/>`;

  // Header band
  s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="40" fill="url(#band)"/>`;
  s += `<circle cx="${bx + bw - 180}" cy="${by + 70}" r="360" fill="url(#blob)"/>`;
  s += `<text x="${bx + 48}" y="${by + 78}" font-size="30" font-weight="700" fill="#fff" opacity="0.9" letter-spacing="3">AKSHAR CONNECT · KARYAKARTA REPORT</text>`;
  s += `<text x="${bx + 48}" y="${by + 158}" font-size="68" font-weight="800" fill="#fff">Devotees &amp; Families</text>`;
  s += `<text x="${bx + 48}" y="${by + 206}" font-size="30" font-weight="600" fill="#fff" opacity="0.92">Male · Regular + Sadbhav · Yuvako &amp; Balako${meta && meta.date ? ' · ' + esc(meta.date) : ''}</text>`;
  const pills = [
    ['Karyakartas', nf(totals.karyakartas)], ['Devotees', nf(totals.total)], ['Families', nf(totals.families)],
    ['Regular', nf(totals.regular)], ['Sadbhav', nf(totals.sadbhav)],
  ];
  const pillRight = bx + bw - 40;
  let px = bx + 48, py = by + 236;
  pills.forEach(([l, v]) => {
    const pw = 56 + (l.length + v.length) * 18;
    if (px + pw > pillRight) { px = bx + 48; py += 60; }
    s += `<rect x="${px}" y="${py}" width="${pw}" height="50" rx="25" fill="#ffffff" opacity="0.18"/>`;
    s += `<text x="${px + 24}" y="${py + 33}" font-size="27" font-weight="700" fill="#fff"><tspan opacity="0.85">${esc(l)} </tspan><tspan font-weight="800">${esc(v)}</tspan></text>`;
    px += pw + 18;
  });

  // Sections
  let y = by + bh + 24;
  sections.forEach((sec) => { const r = drawSection(y, sec, rowH); s += r.svg; y = r.bottom + SGAP; });

  // Footer
  s += `<text x="${W / 2}" y="${y + 36}" font-size="26" font-weight="600" fill="${T.mut}" text-anchor="middle">Akshar Connect · Jai Swaminarayan</text>`;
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
