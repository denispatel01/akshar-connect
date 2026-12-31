// Bus chart helpers: sofa keys and numbers, matching booked people to sofas, and the
// WhatsApp / PDF / Excel forms of the chart. No React in here.
import { BUS_SEAT_TYPES } from '../services/busService';

export const DECKS = { L: 'Lower deck', U: 'Upper deck' };
// Seat fills on the chart, in the PDF and in both themes (always dark text on top).
export const SEAT_FILL = { single_sofo: '#86CBD0', double_sofo: '#FFC55C', sharing_sofo: '#B9D98C' };
const SEAT_PALE = { single_sofo: '#E0F2F3', double_sofo: '#FFF0CF', sharing_sofo: '#EEF6E0' };
const INK = '#2B1A12';

const side = (key) => key[2];
const rowOf = (key) => Number(key.split('-')[2]);

// Everything the screen and the exports need, worked out once from the saved sofas.
export function buildChart(saved, config) {
  const filled = Object.keys(saved).filter(k => saved[k].passengers.length || saved[k].reserved).map(rowOf);
  const rows = Math.max(config.rows, ...filled);
  const keys = [];
  for (const d of ['L', 'U']) for (let n = 1; n <= rows; n++) keys.push(`${d}-S-${n}`, `${d}-D-${n}`);
  const seat = (k) => saved[k] || { seatKey: k, passengers: [], reserved: false, config: {}, seatType: side(k) === 'S' ? 'single_sofo' : 'double_sofo' };
  const seats = Object.fromEntries(keys.map(k => [k, seat(k)]));
  // LS1, LD1 … A single-side sofa that is really a double continues the double numbers.
  const autoLabel = (k) => {
    const [d, s] = k.split('-');
    if (s === 'D' || seats[k].seatType === 'single_sofo') return `${d}${s}${rowOf(k)}`;
    const extra = keys.filter(x => x[0] === d && side(x) === 'S' && seats[x].seatType !== 'single_sofo' && rowOf(x) <= rowOf(k)).length;
    return `${d}D${rows + extra}`;
  };
  const label = (k) => String(seats[k]?.config?.label || '') || autoLabel(k);
  const pair = (d, n) => (config.flip ? [`${d}-D-${n}`, `${d}-S-${n}`] : [`${d}-S-${n}`, `${d}-D-${n}`]);
  const people = keys.flatMap(k => seats[k].passengers.map(p => ({ ...p, seatKey: k })));
  const free = keys.filter(k => !seats[k].reserved && !seats[k].passengers.length);
  return { rows, keys, seats, label, autoLabel, pair, people, free, reserved: keys.filter(k => seats[k].reserved).length };
}

// ── Matching a booked name to a name on the chart ────────────────────────────
// The two lists are typed by different people: "Priyankkumar Navneetbhai Mistry" and
// "Priyankbhai N. Mistry" are one person.
function nameParts(name) {
  const t = String(name || '').toLowerCase().replace(/[^\p{L}\p{M}\s]/gu, ' ').split(/\s+/)
    .filter(w => w && !['bhai', 'ben', 'kumar', 'dr'].includes(w))
    .map(w => (w.length > 5 ? w.replace(/(bhai|ben|kumar)$/, '') : w).replace(/sh/g, 's').replace(/th/g, 't'));
  return { all: t.join(' '), first: t[0] || '', mid: t.length > 2 ? t[1] : '', last: t.length > 1 ? t[t.length - 1] : '' };
}

// Returns { unseated, maybe, extra }: booked people with no sofa, booked people who may be
// a differently written name on the chart ({ person, seated }), and chart people not in bookings.
export function matchPeople(booked, seated) {
  const A = booked.map(p => ({ p, n: nameParts(p.name) }));
  const B = seated.map(p => ({ p, n: nameParts(p.name) }));
  const ends = (a, b) => a.n.last && a.n.first === b.n.first && a.n.last === b.n.last;
  const tests = [
    (a, b) => a.p.devoteeId && a.p.devoteeId === b.p.devoteeId,
    (a, b) => a.n.all && a.n.all === b.n.all,
    (a, b) => ends(a, b) && (!a.n.mid || !b.n.mid || a.n.mid[0] === b.n.mid[0]),
    ends,
  ];
  const usedA = new Set(); const usedB = new Set(); const maybe = [];
  tests.forEach((same, level) => A.forEach((a) => {
    if (usedA.has(a)) return;
    const b = B.find(x => !usedB.has(x) && same(a, x));
    if (!b) return;
    usedA.add(a); usedB.add(b);
    if (level === 3) maybe.push({ person: a.p, seated: b.p });
  }));
  return { unseated: A.filter(a => !usedA.has(a)).map(a => a.p), maybe, extra: B.filter(b => !usedB.has(b)).map(b => b.p) };
}

// Put each booking's unseated people together on an empty sofa of the type they booked.
export function autoSeat(chart, unseated) {
  const free = [...chart.free]; const changes = {}; let placed = 0;
  const groups = {};
  unseated.forEach(p => { (groups[p.bookingId] ||= []).push(p); });
  const take = (wantSingle) => {
    const i = free.findIndex(k => (chart.seats[k].seatType === 'single_sofo') === wantSingle);
    return i < 0 ? null : free.splice(i, 1)[0];
  };
  // Pairs and families first, so a lone person never takes the last double sofa.
  Object.values(groups).sort((a, b) => b.length - a.length).forEach((g) => {
    const single = g[0].seatType === 'single_sofo' && g.length === 1;
    const k = take(single) || (g.length === 1 ? take(!single) : null);
    if (!k) return;
    changes[k] = { passengers: g.map(({ name, devoteeId }) => ({ name, devoteeId })) };
    placed += g.length;
  });
  return { changes, placed };
}

// ── Exports ──────────────────────────────────────────────────────────────────
const typeWord = (s) => BUS_SEAT_TYPES[s.seatType].short;
export const chartHeading = (event) => [event.title, event.destination, event.date].filter(Boolean).join(' · ');

export function chartText(event, chart) {
  const out = [chartHeading(event)];
  for (const d of ['L', 'U']) {
    out.push('', DECKS[d]);
    chart.keys.filter(k => k[0] === d).forEach(k => {
      const s = chart.seats[k];
      out.push(`${chart.label(k)} (${typeWord(s).toLowerCase()}): ${s.passengers.map(p => p.name).join(', ') || (s.reserved ? 'reserved' : 'empty')}`);
    });
  }
  out.push('', `Total devotees: ${chart.people.length}`);
  return out.join('\n');
}

const fileName = (event, ext) => `${(event.title || 'Bus').replace(/[^\p{L}\p{M}\p{N} ._-]+/gu, ' ').trim()} bus chart.${ext}`;

// Drawn on a canvas because the browser joins Gujarati letters correctly; PDF fonts do not.
function chartCanvas(event, chart) {
  const W = 2970, H = 2100, M = 70;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const font = (px, w = 600) => { x.font = `${w} ${px}px "Plus Jakarta Sans","Noto Sans Gujarati",sans-serif`; };
  const right = (t, X, Y) => { x.textAlign = 'right'; x.fillText(t, X, Y); x.textAlign = 'left'; };
  const wrap = (t, w) => {
    const o = []; let l = '';
    for (const p of t.split(' ')) { const q = l ? `${l} ${p}` : p; if (l && x.measureText(q).width > w) { o.push(l); l = p; } else l = q; }
    return [...o, l];
  };
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = INK; x.strokeStyle = INK;
  font(60, 700); x.fillText(chartHeading(event), M, M + 56, W - 2 * M - 640);
  font(40); right(`Total devotees: ${chart.people.length}`, W - M, M + 54);
  const top = M + 100, DW = (W - 2 * M - 70) / 2, DH = H - top - M, P = 26, G = 16;
  const rh = (DH - 110 - P - G * (chart.rows - 1)) / chart.rows;
  ['L', 'U'].forEach((d, di) => {
    const X = M + di * (DW + 70);
    x.lineWidth = 4; x.beginPath(); x.roundRect(X, top, DW, DH, [70, 70, 24, 24]); x.stroke();
    x.fillStyle = INK; font(46, 700); x.fillText(DECKS[d], X + 60, top + 72);
    if (d === 'L') { font(34); right('Driver', X + DW - 60, top + 70); }
    for (let n = 1; n <= chart.rows; n++) {
      const pr = chart.pair(d, n), y = top + 110 + (n - 1) * (rh + G);
      const wt = pr.map(k => (chart.seats[k].seatType === 'single_sofo' ? 1 : 1.75)), w = DW - 2 * P - 44;
      let cx = X + P;
      pr.forEach((k, i) => {
        const s = chart.seats[k], bw = w * wt[i] / (wt[0] + wt[1]), names = s.passengers.map(p => p.name);
        x.fillStyle = names.length ? SEAT_PALE[s.seatType] : '#fff';
        x.beginPath(); x.roundRect(cx, y, bw, rh, 18); x.fill();
        x.fillStyle = s.reserved ? '#E5E7EB' : SEAT_FILL[s.seatType];
        x.beginPath(); x.roundRect(cx, y, bw, 50, [18, 18, 0, 0]); x.fill();
        x.lineWidth = 4; x.setLineDash(s.reserved ? [14, 10] : []);
        x.beginPath(); x.roundRect(cx, y, bw, rh, 18); x.stroke(); x.setLineDash([]);
        x.fillStyle = INK; font(30, 700); x.fillText(chart.label(k), cx + 18, y + 36);
        right(names.length ? String(names.length) : typeWord(s), cx + bw - 18, y + 36);
        if (s.reserved) {
          x.beginPath(); x.moveTo(cx + 8, y + 58); x.lineTo(cx + bw - 8, y + rh - 8); x.moveTo(cx + bw - 8, y + 58); x.lineTo(cx + 8, y + rh - 8); x.stroke();
          font(36); const tw = x.measureText('Reserved').width, my = y + 25 + rh / 2;
          x.fillStyle = '#fff'; x.fillRect(cx + bw / 2 - tw / 2 - 14, my - 30, tw + 28, 60);
          x.fillStyle = INK; x.fillText('Reserved', cx + bw / 2 - tw / 2, my + 12);
        } else if (names.length) {
          // Largest size at which every name fits its sofa.
          let px = 36, L;
          for (; px > 12; px--) { font(px); L = names.map(t => wrap(t, bw - 36)); if (L.flat().length * px * 1.25 + names.length * 5 <= rh - 62 && L.flat().every(t => x.measureText(t).width <= bw - 36)) break; }
          let ty = y + 56 + px;
          L.forEach(g => { g.forEach(t => { x.fillText(t, cx + 18, ty, bw - 36); ty += px * 1.25; }); ty += 5; });
        }
        cx += bw + 44;
      });
    }
  });
  return c;
}

export async function downloadChartPdf(event, chart) {
  const { jsPDF } = await import('jspdf');
  try { await document.fonts.load('600 36px "Plus Jakarta Sans"'); } catch { /* falls back to a system font */ }
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  doc.addImage(chartCanvas(event, chart).toDataURL('image/jpeg', 0.93), 'JPEG', 0, 0, 297, 210);
  doc.save(fileName(event, 'pdf'));
}

// Same layout the importer below reads, so a downloaded chart can be loaded again.
export async function downloadChartExcel(event, chart) {
  const XLSX = await import('xlsx');
  const cell = (k) => {
    const s = chart.seats[k];
    return `${chart.label(k)} (${typeWord(s).toLowerCase()})\n${s.passengers.map(p => p.name).join('\n') || (s.reserved ? '✕ Reserved' : 'Empty')}`;
  };
  const grid = [[`${chartHeading(event)} (total devotees: ${chart.people.length})`], [], [DECKS.L, '', '', DECKS.U]];
  for (let n = 1; n <= chart.rows; n++) grid.push([...chart.pair('L', n).map(cell), '', ...chart.pair('U', n).map(cell)]);
  const a = XLSX.utils.aoa_to_sheet(grid);
  a['!cols'] = [30, 38, 4, 30, 38].map(wch => ({ wch }));
  const b = XLSX.utils.aoa_to_sheet([['No.', 'Name', 'Sofa', 'Deck', 'Type'],
    ...chart.people.map((p, i) => [i + 1, p.name, chart.label(p.seatKey), DECKS[p.seatKey[0]], typeWord(chart.seats[p.seatKey])])]);
  b['!cols'] = [6, 42, 9, 14, 10].map(wch => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, a, 'Sofa chart');
  XLSX.utils.book_append_sheet(wb, b, 'Devotee list');
  XLSX.writeFile(wb, fileName(event, 'xlsx'));
}

// Read a "Sofa chart" workbook → { rows, flip, seats: { seatKey: patch }, people }.
export async function readChartExcel(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer());
  const sheet = wb.Sheets['Sofa chart'];
  if (!sheet) throw new Error('This file has no “Sofa chart” sheet. Use the Excel file downloaded from the bus chart.');
  const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: true });
  const parse = (v) => {
    const [head, ...rest] = String(v || '').replace(/\r/g, '').split('\n').map(t => t.trim());
    const m = /^(.+?) \((single|double|sharing)\)$/i.exec(head || '');
    if (!m) return null;
    const names = rest.filter(Boolean);
    const reserved = names.length === 1 && /^✕?\s*reserved$/i.test(names[0]);
    return { label: m[1], seatType: `${m[2].toLowerCase()}_sofo`, reserved, passengers: reserved || (names.length === 1 && /^empty$/i.test(names[0])) ? [] : names.map(name => ({ name, devoteeId: '' })) };
  };
  const lines = grid.map(r => [0, 1, 3, 4].map(c => parse(r[c]))).filter(r => r.every(Boolean));
  if (!lines.length) throw new Error('No sofas were found in the “Sofa chart” sheet.');
  if (lines.length > 10) throw new Error('This chart has more than 10 rows, which the bus chart does not support.');
  // The narrow side is the one holding single sofas.
  const singles = (c) => lines.filter(r => r[c].seatType === 'single_sofo').length;
  const flip = singles(1) > singles(0);
  const seats = {};
  lines.forEach((r, i) => ['L', 'U'].forEach((d, di) => ['S', 'D'].forEach((s) => {
    seats[`${d}-${s}-${i + 1}`] = r[di * 2 + ((s === 'D') !== flip ? 1 : 0)];
  })));
  // Keep a sofa number only where it differs from the automatic one.
  const auto = buildChart(Object.fromEntries(Object.entries(seats).map(([k, s]) => [k, { ...s, config: {} }])), { rows: lines.length, flip });
  const out = Object.fromEntries(Object.entries(seats).map(([k, { label, ...s }]) => [k, { ...s, config: label === auto.autoLabel(k) ? {} : { label } }]));
  return { rows: lines.length, flip, seats: out, people: auto.people.length };
}
