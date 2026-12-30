// ===========================================================================
// Karyakarta stats — per-karyakarta devotee & family counts, plus ONE portrait
// share image (4K-friendly) built in the browser for sending on WhatsApp.
// ---------------------------------------------------------------------------
// computeKaryakartaStats() is the single source of truth shared by the on-screen
// dashboard (KaryakartaStatsPage) and the poster below, so the numbers always
// match. Counts only Regular + Sadbhav (Darshan-only and untagged are excluded,
// matching the rest of the app). Sadbhav = 75% + 50% combined.
// The poster is drawn as an SVG then rasterized to a real PNG via an offscreen
// <canvas> (kept ≤ 4096px so it renders on iOS too).
// ===========================================================================
import { reachKeyOf } from '../context/ReachabilityFilter';
import { shortName } from './names';

const REGULAR_KEY = 'reach-active';
const SADBHAV_KEYS = new Set(['reach-moderate', 'reach-50']);

const normKey = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

const isBal = (d) =>
  (d?.tags || []).includes('bal-sabha') || String(d?.yuvakType || '').trim().toLowerCase() === 'bal';

// Some karyakartas run more than one group and want their line reported split.
// Keyed by the karyakarta's short "First Last" name (lower-cased). Buckets are
// tried in order; the first whose match() passes wins, so the last bucket should
// be the catch-all. Bal vs Yuvako uses BOTH the tag (bal-sabha) and yuvakType.
const KK_SPLITS = {
  'ankit modi': [
    { key: 'bal', label: 'Bal Sabha', match: isBal },
    { key: 'yuvako', label: 'Yuvako', match: () => true },
  ],
};

// Group every Regular/Sadbhav devotee by their follow-up karyakarta and tally
// Regular, Sadbhav, total devotees and distinct families (household = familyId,
// falling back to the devotee id for a family-less primary record).
export function computeKaryakartaStats(devotees) {
  const map = new Map(); // key -> { name, base, unassigned, regular, sadbhav, fams:Set }
  const grand = { regular: 0, sadbhav: 0, fams: new Set() };

  for (const d of devotees || []) {
    if (String(d.gender || '').trim().toLowerCase() !== 'male') continue; // male only
    const key = reachKeyOf(d);
    const isRegular = key === REGULAR_KEY;
    const isSadbhav = SADBHAV_KEYS.has(key);
    if (!isRegular && !isSadbhav) continue; // skip Darshan-only & untagged

    const raw = String(d.followupKaryakarta || '').trim();
    let gk, display, base, unassigned = false;
    if (!raw) {
      gk = '__unassigned__'; display = 'Unassigned'; base = '__unassigned__'; unassigned = true;
    } else {
      const sk = normKey(shortName(raw));
      const split = KK_SPLITS[sk];
      if (split) {
        const b = split.find((x) => x.match(d)) || split[split.length - 1];
        gk = sk + '::' + b.key;
        display = shortName(raw) + ' · ' + b.label;
        base = sk;
      } else {
        gk = normKey(raw); display = shortName(raw); base = gk;
      }
    }

    if (!map.has(gk)) map.set(gk, { name: display, base, unassigned, regular: 0, sadbhav: 0, fams: new Set() });
    const e = map.get(gk);
    const famKey = d.familyId || d.id;
    if (isRegular) { e.regular++; grand.regular++; }
    else { e.sadbhav++; grand.sadbhav++; }
    e.fams.add(famKey);
    grand.fams.add(famKey);
  }

  const rows = [...map.values()].map((e) => ({
    name: e.name,
    base: e.base,
    unassigned: e.unassigned,
    regular: e.regular,
    sadbhav: e.sadbhav,
    total: e.regular + e.sadbhav,
    families: e.fams.size,
  }));

  // Sort by total devotees (desc), then families (desc), then name — but always
  // push the "Unassigned" bucket to the bottom.
  rows.sort((a, b) => {
    if (a.unassigned !== b.unassigned) return a.unassigned ? 1 : -1;
    return b.total - a.total || b.families - a.families || a.name.localeCompare(b.name);
  });

  return {
    rows,
    totals: {
      // A split karyakarta is still one person for the headline count.
      karyakartas: new Set(rows.filter((r) => !r.unassigned).map((r) => r.base)).size,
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
};

const W = 1200, PAD = 44;

function buildSVG(stats, meta) {
  const { rows, totals } = stats;
  const nAll = rows.length;
  // Fit rows into a sensible height; shrink row height before capping the list.
  const HEAD = 360, THEAD = 74, GRAND = 92, FOOT = 74;
  const chromeH = PAD + HEAD + 24 + THEAD + GRAND + FOOT + PAD;
  const maxBodyH = 4096 - chromeH;
  let rowH = 86;
  let shown = rows;
  if (nAll * rowH > maxBodyH) rowH = Math.max(46, Math.floor(maxBodyH / nAll));
  if (rowH === 46 && nAll * 46 > maxBodyH) { shown = rows.slice(0, Math.floor(maxBodyH / 46)); }
  const nShown = shown.length;
  const bodyH = nShown * rowH;
  const H = chromeH + bodyH;

  // Column geometry
  const left = PAD, right = W - PAD;
  const nameX = left + 84;
  const numLeft = 636;
  const colW = (right - numLeft) / 4;
  const cR = (i) => numLeft + colW * (i + 1) - 14;       // right edge of value
  const cC = (i) => numLeft + colW * i + colW / 2;        // centre for header

  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Segoe UI','Helvetica Neue',Arial,sans-serif">`;
  s += `<defs><linearGradient id="band" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${T.hA}"/><stop offset="1" stop-color="${T.hB}"/></linearGradient>`;
  s += `<radialGradient id="blob" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="${T.page}"/>`;

  // Header band
  const bx = PAD, bw = W - 2 * PAD, by = PAD, bh = HEAD;
  s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="40" fill="url(#band)"/>`;
  s += `<circle cx="${bx + bw - 180}" cy="${by + 70}" r="360" fill="url(#blob)"/>`;
  s += `<text x="${bx + 48}" y="${by + 78}" font-size="30" font-weight="700" fill="#fff" opacity="0.9" letter-spacing="3">AKSHAR CONNECT · KARYAKARTA REPORT</text>`;
  s += `<text x="${bx + 48}" y="${by + 158}" font-size="68" font-weight="800" fill="#fff">Devotees &amp; Families</text>`;
  s += `<text x="${bx + 48}" y="${by + 206}" font-size="30" font-weight="600" fill="#fff" opacity="0.92">Male · Regular + Sadbhav · by karyakarta${meta && meta.date ? ' · ' + esc(meta.date) : ''}</text>`;
  // Summary pills
  const pills = [
    ['Karyakartas', nf(totals.karyakartas)],
    ['Devotees', nf(totals.total)],
    ['Families', nf(totals.families)],
    ['Regular', nf(totals.regular)],
    ['Sadbhav', nf(totals.sadbhav)],
  ];
  const pillRight = bx + bw - 40;
  let px = bx + 48, py = by + 236;
  pills.forEach(([l, v]) => {
    const pw = 56 + (l.length + v.length) * 18;
    if (px + pw > pillRight) { px = bx + 48; py += 60; } // wrap to next line
    s += `<rect x="${px}" y="${py}" width="${pw}" height="50" rx="25" fill="#ffffff" opacity="0.18"/>`;
    s += `<text x="${px + 24}" y="${py + 33}" font-size="27" font-weight="700" fill="#fff"><tspan opacity="0.85">${esc(l)} </tspan><tspan font-weight="800">${esc(v)}</tspan></text>`;
    px += pw + 18;
  });

  // Table card
  const ty = by + bh + 24;
  const tableH = THEAD + bodyH + GRAND;
  s += `<rect x="${left}" y="${ty}" width="${W - 2 * PAD}" height="${tableH}" rx="32" fill="${T.card}"/>`;
  s += `<rect x="${left}" y="${ty}" width="${W - 2 * PAD}" height="${tableH}" rx="32" fill="none" stroke="${T.line}" stroke-width="2"/>`;

  // Table header
  const thY = ty + THEAD * 0.64;
  s += `<rect x="${left}" y="${ty}" width="${W - 2 * PAD}" height="${THEAD}" rx="32" fill="${T.soft}"/>`;
  s += `<rect x="${left}" y="${ty + THEAD - 32}" width="${W - 2 * PAD}" height="32" fill="${T.soft}"/>`;
  s += `<text x="${nameX}" y="${thY}" font-size="30" font-weight="800" fill="${T.ink}">Karyakarta</text>`;
  const heads = [['Regular', T.reg], ['Sadbhav', T.sad], ['Total', T.ink], ['Families', T.fam]];
  heads.forEach(([l, c], i) => { s += `<text x="${cC(i)}" y="${thY}" font-size="27" font-weight="800" fill="${c}" text-anchor="middle">${l}</text>`; });

  // Body rows
  let y = ty + THEAD;
  const fs = rowH >= 76 ? 36 : rowH >= 60 ? 32 : 28;
  const maxCh = Math.max(12, Math.floor((numLeft - nameX - 20) / (fs * 0.56)));
  shown.forEach((r, i) => {
    const cy = y + rowH / 2;
    if (i % 2 === 1) s += `<rect x="${left + 2}" y="${y}" width="${W - 2 * PAD - 4}" height="${rowH}" fill="${T.even}"/>`;
    if (i > 0) s += `<line x1="${left + 24}" y1="${y}" x2="${right - 24}" y2="${y}" stroke="${T.line}" stroke-width="1.4"/>`;
    // rank
    s += `<circle cx="${left + 44}" cy="${cy}" r="${Math.min(22, rowH * 0.3)}" fill="${r.unassigned ? '#ECECEC' : T.soft}"/>`;
    s += `<text x="${left + 44}" y="${cy + fs * 0.32}" font-size="${fs * 0.72}" font-weight="800" fill="${r.unassigned ? T.mut : T.accent}" text-anchor="middle">${r.unassigned ? '—' : i + 1}</text>`;
    s += `<text x="${nameX}" y="${cy + fs * 0.34}" font-size="${fs}" font-weight="700" fill="${T.ink}">${esc(trunc(r.name, maxCh))}</text>`;
    const vals = [[r.regular, T.reg, 700], [r.sadbhav, T.sad, 700], [r.total, T.accent, 800], [r.families, T.fam, 700]];
    vals.forEach(([v, c, w], ci) => { s += `<text x="${cR(ci)}" y="${cy + fs * 0.34}" font-size="${fs + (ci === 2 ? 3 : 0)}" font-weight="${w}" fill="${c}" text-anchor="end">${nf(v)}</text>`; });
    y += rowH;
  });

  // Grand total row
  s += `<rect x="${left}" y="${y}" width="${W - 2 * PAD}" height="${GRAND}" fill="${T.soft}"/>`;
  s += `<rect x="${left}" y="${y}" width="${W - 2 * PAD}" height="${GRAND}" rx="32" fill="none"/>`;
  const gy = y + GRAND * 0.62;
  s += `<text x="${nameX - 0}" y="${gy}" font-size="34" font-weight="800" fill="${T.ink}">TOTAL</text>`;
  const gvals = [[totals.regular, T.reg], [totals.sadbhav, T.sad], [totals.total, T.accent], [totals.families, T.fam]];
  gvals.forEach(([v, c], ci) => { s += `<text x="${cR(ci)}" y="${gy}" font-size="${ci === 2 ? 40 : 36}" font-weight="800" fill="${c}" text-anchor="end">${nf(v)}</text>`; });

  // Footer
  const fy = ty + tableH + FOOT * 0.6;
  s += `<text x="${W / 2}" y="${fy}" font-size="26" font-weight="600" fill="${T.mut}" text-anchor="middle">Akshar Connect · Jai Swaminarayan${nShown < nAll ? ` · showing top ${nShown} of ${nAll}` : ''}</text>`;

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
  if (!stats || !stats.rows || !stats.rows.length) throw new Error('No Regular or Sadbhav devotees to report yet.');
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
