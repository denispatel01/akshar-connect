// ===========================================================================
// Bal Sabha sharing — WhatsApp draft messages + downloadable images
// (single-week invitation, and a 4K-portrait 1/2/3-month schedule).
// Pure canvas drawing so it works offline with no libraries.
// ===========================================================================

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function prettyDate(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso || '';
  return `${WD[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${MO[d.getMonth()]} ${d.getFullYear()}`;
}
const shortDate = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? iso : `${String(d.getDate()).padStart(2, '0')} ${MO[d.getMonth()]}`; };
const kkText = (p) => (p.karyakartas || []).join(' & ');

// ── WhatsApp draft messages ──────────────────────────────────────────────────
export function draftSabhaMsg(p) {
  return `Jai Swaminarayan 🙏\n\n*Bal Sabha Seva reminder*\n📅 ${prettyDate(p.date)}\n🙋 Sabha Karyakarta: ${kkText(p) || '—'}\n\nKrupya Bal Sabha nu aayojan sambhali lesho. Aabhar! 🙏`;
}
export function draftSnacksMsg(p) {
  return `Jai Swaminarayan 🙏\n\n*Bal Sabha — Nasto (snacks) Seva*\n📅 ${prettyDate(p.date)}\n🍎 Snacks Seva: ${p.snacksSeva || '—'}${p.foodItem ? `\n🍽️ Item: ${p.foodItem}` : ''}\n\nKrupya nasto ni taiyari rakhsho. Aabhar! 🙏`;
}
export function waLink(mobile, text) {
  const d = String(mobile || '').replace(/\D/g, '');
  const to = d ? (d.length === 10 ? '91' + d : d) : '';
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

// ── Canvas helpers ───────────────────────────────────────────────────────────
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function wrap(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines;
}
function download(canvas, filename) {
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }, 'image/png');
}

const NAVY = '#003158', SAFFRON = '#E56F18', CREAM = '#FFF7EE', INK = '#1E2A38', MUTED = '#6B7280';

// ── Single-week invitation image (portrait 1080×1920) ────────────────────────
export function downloadInviteImage(p, mandalName = 'Adajan Satsang Mandal') {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // Background
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  // Top band
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, 300);
  ctx.fillStyle = SAFFRON; ctx.fillRect(0, 300, W, 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 54px Georgia, serif'; ctx.fillText('🙏 Bal Sabha 🙏', W / 2, 150);
  ctx.font = '30px Georgia, serif'; ctx.fillStyle = '#FFD9B8'; ctx.fillText(mandalName, W / 2, 215);

  // Date card
  let y = 430;
  ctx.fillStyle = SAFFRON; ctx.font = 'bold 40px Georgia, serif'; ctx.fillText(WD[new Date(p.date).getDay()] || '', W / 2, y); y += 70;
  ctx.fillStyle = INK; ctx.font = 'bold 72px Georgia, serif';
  const d = new Date(p.date); ctx.fillText(isNaN(d.getTime()) ? p.date : `${String(d.getDate()).padStart(2, '0')} ${MO[d.getMonth()]} ${d.getFullYear()}`, W / 2, y); y += 110;

  const row = (label, value, color) => {
    if (!value) return;
    roundRect(ctx, 90, y, W - 180, 150, 24); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = MUTED; ctx.font = 'bold 26px Arial'; ctx.fillText(label.toUpperCase(), 125, y + 48);
    ctx.fillStyle = color; ctx.font = 'bold 40px Arial';
    const lines = wrap(ctx, value, W - 260); ctx.fillText(lines[0], 125, y + 105);
    ctx.textAlign = 'center';
    y += 180;
  };
  row('Sabha Karyakarta', kkText(p), NAVY);
  row('Snacks Seva', p.snacksSeva, '#15803D');
  row('Food Item', p.foodItem, SAFFRON);
  if (p.notes) row('Note', p.notes, INK);

  // Footer
  ctx.fillStyle = NAVY; ctx.fillRect(0, H - 120, W, 120);
  ctx.fillStyle = '#fff'; ctx.font = '28px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Jai Swaminarayan · Akshar Connect', W / 2, H - 55);

  download(c, `bal-sabha-${p.date}.png`);
}

// ── Multi-week schedule image (4K portrait 2160×3840+, auto-height) ──────────
export function downloadScheduleImage(plans, { months = 1, mandalName = 'Adajan Satsang Mandal' } = {}) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const until = new Date(today); until.setMonth(until.getMonth() + months);
  const rows = plans
    .filter(p => { const d = new Date(p.date); return d >= today && d < until; })
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const W = 2160;
  const headerH = 520, rowH = 230, footerH = 160, padX = 90;
  const H = Math.max(3840, headerH + rows.length * rowH + footerH + 60);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  // Header
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, headerH - 40);
  ctx.fillStyle = SAFFRON; ctx.fillRect(0, headerH - 40, W, 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = 'bold 110px Georgia, serif'; ctx.fillText('Bal Sabha Schedule', W / 2, 190);
  ctx.font = '48px Georgia, serif'; ctx.fillStyle = '#FFD9B8'; ctx.fillText(mandalName, W / 2, 265);
  const range = rows.length ? `${shortDate(rows[0].date)} – ${shortDate(rows[rows.length - 1].date)} ${new Date(rows[rows.length - 1].date).getFullYear()}` : '';
  ctx.font = 'bold 44px Arial'; ctx.fillStyle = '#fff'; ctx.fillText(`${months} month${months > 1 ? 's' : ''}  ·  ${range}`, W / 2, 360);

  // Rows
  let y = headerH;
  ctx.textAlign = 'left';
  rows.forEach((p, i) => {
    const cancelled = p.status === 'cancelled';
    roundRect(ctx, padX, y, W - padX * 2, rowH - 30, 28);
    ctx.fillStyle = i % 2 ? '#FFFFFF' : '#FDF1E3'; ctx.fill();
    const d = new Date(p.date);
    // Date block (left)
    ctx.fillStyle = cancelled ? MUTED : SAFFRON; ctx.font = 'bold 96px Georgia, serif';
    ctx.fillText(String(d.getDate()).padStart(2, '0'), padX + 50, y + 118);
    ctx.font = 'bold 40px Arial'; ctx.fillText(`${MO[d.getMonth()]} · ${WD[d.getDay()].slice(0, 3)}`, padX + 45, y + 165);
    // Details (right of date)
    const x = padX + 360;
    if (cancelled) {
      ctx.fillStyle = '#B91C1C'; ctx.font = 'bold 64px Arial'; ctx.fillText('CANCELLED', x, y + 120);
    } else {
      ctx.fillStyle = NAVY; ctx.font = 'bold 54px Arial';
      ctx.fillText('🙋 ' + (kkText(p) || '—'), x, y + 75, W - x - padX - 40);
      ctx.fillStyle = '#15803D'; ctx.font = '48px Arial';
      ctx.fillText('🍎 ' + (p.snacksSeva || '—') + (p.foodItem ? '  ·  ' + p.foodItem : ''), x, y + 145, W - x - padX - 40);
    }
    y += rowH;
  });
  if (!rows.length) { ctx.fillStyle = MUTED; ctx.font = '60px Arial'; ctx.textAlign = 'center'; ctx.fillText('No Bal Sabha scheduled in this period.', W / 2, headerH + 200); }

  // Footer
  ctx.fillStyle = NAVY; ctx.fillRect(0, H - footerH, W, footerH);
  ctx.fillStyle = '#fff'; ctx.font = '48px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Jai Swaminarayan · Akshar Connect', W / 2, H - 60);

  download(c, `bal-sabha-schedule-${months}month-${today.toISOString().slice(0, 10)}.png`);
}
