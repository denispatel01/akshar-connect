import React, { useEffect, useMemo, useRef, useState } from 'react';
import PageTitle from '../components/PageTitle';
import { createPortal } from 'react-dom';
import {
  Plus, ArrowLeft, Trophy, Pencil, Trash2, Share2, Download, X, Check,
  Users, Target as TargetIcon, CheckCircle2, Percent, RefreshCw, UserPlus,
  ListPlus, History, CalendarDays, Medal, Award, Type, AlignLeft, Ruler, Info, Save, Loader2,
  Hash, User, Sigma, StickyNote, Scale, TrendingUp, Flower2, Inbox, Coins,
} from 'lucide-react';
import { IconTile, SectionTitle, StatBox } from '../components/Kit';

// Rank badge: gold trophy / silver medal / bronze award, then the plain number.
function RankBadge({ i }) {
  if (i === 0) return <Trophy className="mx-auto h-4 w-4 text-amber-500" />;
  if (i === 1) return <Medal className="mx-auto h-4 w-4 text-slate-400" />;
  if (i === 2) return <Award className="mx-auto h-4 w-4 text-orange-600 dark:text-orange-400" />;
  return <>{i + 1}</>;
}
import { leaderboardService, COMMON_UNITS } from '../services/leaderboardService';
import { isAdminRole } from '../utils/navItems';
import { alertError, confirmDialog } from '../utils/sweetAlert';

// ── helpers ──────────────────────────────────────────────────────────────────
const num = (v) => { const n = Number(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(n) ? 0 : n; };
const fmt = (n) => (+(num(n).toFixed(2))).toLocaleString('en-IN');
const pct = (done, target) => (num(target) > 0 ? (num(done) / num(target)) * 100 : 0);
const fmtPct = (p) => p.toFixed(2) + '%';

function boardTotals(entries) {
  const target = entries.reduce((s, e) => s + num(e.target), 0);
  const done = entries.reduce((s, e) => s + num(e.done), 0);
  return { target, done, overall: pct(done, target), count: entries.length };
}

// ═══════════════════════════════════════════════════════════════════════════
// Share image — draws the board onto a canvas matching the leaderboard design
// (green header, stat row, table, TOTAL footer). Returns a Blob (PNG).
// ═══════════════════════════════════════════════════════════════════════════
async function renderBoardImage(board, entries) {
  const S = 2; // supersample for crisp text
  const W = 660;
  const padX = 12;
  const headerH = board.subtitle ? 78 : 60;
  const statH = 76;
  const colH = 34;
  const rowBase = 44;
  const footerH = 42;

  // Pre-measure row heights (long names wrap to 2 lines).
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = `700 16px Inter, system-ui, sans-serif`;
  const nameColW = 232;
  const rowLines = entries.map((e) => {
    const words = String(e.leaderName || '').split(' ');
    let line = '', lines = 1;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (measure.measureText(test).width > nameColW - 16 && line) { lines++; line = w; }
      else line = test;
    }
    return Math.min(lines, 2);
  });
  const rowHeights = rowLines.map((l) => (l > 1 ? rowBase + 18 : rowBase));
  const bodyH = rowHeights.reduce((s, h) => s + h, 0);
  const H = headerH + statH + colH + bodyH + footerH + 8;

  const canvas = document.createElement('canvas');
  canvas.width = W * S; canvas.height = H * S;
  const ctx = canvas.getContext('2d');
  ctx.scale(S, S);
  ctx.textBaseline = 'middle';

  const GREEN = '#1B5E20', GREEN2 = '#2E7D32', LIME = '#43A047';
  const BLUE = '#1976D2', PURPLE = '#7E57C2';

  // bg
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);

  // ── Header
  ctx.fillStyle = GREEN; ctx.fillRect(0, 0, W, headerH);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = `800 21px Inter, system-ui, sans-serif`;
  ctx.fillText('🌸 ' + (board.title || 'Leaderboard'), W / 2, board.subtitle ? 26 : headerH / 2);
  if (board.subtitle) {
    ctx.font = `600 13px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#C8E6C9';
    // wrap subtitle
    const words = board.subtitle.split(' ');
    let line = '', y = 52; const lines = [];
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (measure.measureText(test).width > W - 40 && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, W / 2, y + i * 16));
  }

  // thin lime bar
  ctx.fillStyle = LIME; ctx.fillRect(0, headerH, W, 8);

  // ── Stat row (4 cells)
  const sy = headerH + 8;
  const cells = [
    { big: String(entries.length), label: 'KARYAKARTAS', color: BLUE },
    { big: fmt(boardTotals(entries).target), label: 'TOTAL TARGET', color: PURPLE },
    { big: fmt(boardTotals(entries).done), label: 'DONE', color: GREEN2 },
    { big: fmtPct(boardTotals(entries).overall), label: 'OVERALL', color: LIME },
  ];
  const cw = W / 4;
  cells.forEach((c, i) => {
    const cx = cw * i + cw / 2;
    ctx.fillStyle = c.color;
    ctx.font = `800 26px Inter, system-ui, sans-serif`;
    ctx.fillText(c.big, cx, sy + 26);
    ctx.fillStyle = '#9E9E9E';
    ctx.font = `700 10px Inter, system-ui, sans-serif`;
    ctx.fillText(c.label, cx, sy + 54);
  });
  ctx.strokeStyle = '#E0E0E0'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, sy + statH - 8); ctx.lineTo(W, sy + statH - 8); ctx.stroke();

  // ── Column header
  const cy = headerH + 8 + statH - 8;
  ctx.fillStyle = GREEN; ctx.fillRect(0, cy, W, colH);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 15px Inter, system-ui, sans-serif`;
  // columns: SN(46) | name(nameColW) | target | done | pct  -> remaining split
  const snW = 46;
  const restW = W - snW - nameColW; // for target/done/pct
  const tW = restW * 0.3, dW = restW * 0.26, pW = restW * 0.44;
  const xSN = snW / 2;
  const xName = snW + 12;
  const xT = snW + nameColW + tW / 2;
  const xD = snW + nameColW + tW + dW / 2;
  const xP = snW + nameColW + tW + dW + pW / 2;
  ctx.textAlign = 'center'; ctx.fillText('SN', xSN, cy + colH / 2);
  ctx.textAlign = 'left'; ctx.fillText('Katyakarta', xName, cy + colH / 2);
  ctx.textAlign = 'center';
  ctx.fillText(`Target (${board.unit || 'Kg'})`, xT, cy + colH / 2);
  ctx.fillText('Done', xD, cy + colH / 2);
  ctx.fillText('Percentage', xP, cy + colH / 2);

  // ── Body rows
  let ry = cy + colH;
  entries.forEach((e, i) => {
    const h = rowHeights[i];
    const p = pct(e.done, e.target);
    // zebra
    ctx.fillStyle = i % 2 ? '#F7F9F7' : '#FFFFFF';
    ctx.fillRect(0, ry, W, h);
    // percentage cell highlight when 0 (matches design's pale-yellow)
    ctx.fillStyle = p === 0 ? '#FFF8E1' : '#E8F5E9';
    ctx.fillRect(snW + nameColW + tW + dW, ry, pW, h);

    const midY = ry + h / 2;
    ctx.fillStyle = '#607D8B'; ctx.textAlign = 'center';
    ctx.font = `700 15px Inter, system-ui, sans-serif`;
    ctx.fillText(String(i + 1), xSN, midY);

    // name (wrap up to 2 lines)
    ctx.fillStyle = '#1B2A20'; ctx.textAlign = 'left';
    ctx.font = `700 16px Inter, system-ui, sans-serif`;
    const words = String(e.leaderName || '').split(' ');
    let line = '', lines = [];
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (measure.measureText(test).width > nameColW - 16 && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    lines = lines.slice(0, 2);
    const lh = 18;
    const startY = midY - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, li) => ctx.fillText(ln, xName, startY + li * lh));

    ctx.fillStyle = '#37474F'; ctx.textAlign = 'center';
    ctx.font = `700 16px Inter, system-ui, sans-serif`;
    ctx.fillText(num(e.target) ? fmt(e.target) : '', xT, midY);
    ctx.fillText(num(e.done) ? fmt(e.done) : '', xD, midY);
    ctx.fillStyle = p === 0 ? '#E65100' : '#1B5E20';
    ctx.font = `800 16px Inter, system-ui, sans-serif`;
    ctx.fillText(fmtPct(p), xP, midY);

    // bottom border
    ctx.strokeStyle = '#ECEFF1'; ctx.beginPath();
    ctx.moveTo(0, ry + h); ctx.lineTo(W, ry + h); ctx.stroke();
    ry += h;
  });

  // ── Footer TOTAL
  const t = boardTotals(entries);
  ctx.fillStyle = GREEN2; ctx.fillRect(0, ry, W, footerH);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 16px Inter, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('TOTAL', (snW + nameColW) / 2, ry + footerH / 2);
  ctx.fillText(fmt(t.target), xT, ry + footerH / 2);
  ctx.fillText(fmt(t.done), xD, ry + footerH / 2);
  ctx.fillText(fmtPct(t.overall), xP, ry + footerH / 2);

  return await new Promise((res) => canvas.toBlob((b) => res(b), 'image/png', 0.95));
}

function downloadBlob_(blob, safe) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${safe}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// Native share sheet (phones). Returns false if sharing a file isn't supported
// here (e.g. most desktop browsers) so the caller can fall back to a download.
async function shareBoard(board, entries) {
  const blob = await renderBoardImage(board, entries);
  if (!blob) { alertError('Could not create image', 'Please try again.'); return false; }
  const safe = String(board.title || 'leaderboard').replace(/[^\w-]+/g, '_').slice(0, 40);
  const file = new File([blob], `${safe}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: board.title, text: board.title });
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return true; // user cancelled — don't also download
      // otherwise fall through to download
    }
  }
  downloadBlob_(blob, safe);
  return true;
}

// Always downloads the PNG (used by the explicit Download button — handy on PC).
async function downloadBoard(board, entries) {
  const blob = await renderBoardImage(board, entries);
  if (!blob) { alertError('Could not create image', 'Please try again.'); return; }
  const safe = String(board.title || 'leaderboard').replace(/[^\w-]+/g, '_').slice(0, 40);
  downloadBlob_(blob, safe);
}

// ═══════════════════════════════════════════════════════════════════════════
// Create / edit board modal
// ═══════════════════════════════════════════════════════════════════════════
function BoardModal({ board, onClose, onSaved, user }) {
  const [title, setTitle] = useState(board?.title || '');
  const [subtitle, setSubtitle] = useState(board?.subtitle || '');
  const [unit, setUnit] = useState(board?.unit || 'Kg');
  const [busy, setBusy] = useState(false);
  const isEdit = !!board;

  const save = async () => {
    if (!title.trim()) { alertError('Title required', 'Give the leaderboard a name, e.g. "Chandi Padvo - Ghari Seva".'); return; }
    setBusy(true);
    try {
      if (isEdit) {
        await leaderboardService.updateBoard(board.id, { title: title.trim(), subtitle: subtitle.trim(), unit: unit.trim() || 'Kg' }, user?.name || '');
        onSaved?.(board.id);
      } else {
        const id = await leaderboardService.createBoard({ title, subtitle, unit, createdBy: user?.name || '' });
        onSaved?.(id);
      }
    } finally { setBusy(false); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose}>
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-surface p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <SectionTitle icon={isEdit ? Pencil : Trophy} tone="green" title={isEdit ? 'Edit leaderboard' : 'New leaderboard'} />
          <button onClick={onClose} className="rounded-full p-1 text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
        </div>
        <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Type className="h-3 w-3" />Title</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Chandi Padvo - Ghari Seva"
          className="mb-3 w-full rounded-xl border border-border-light bg-bg-base px-3 py-2.5 text-[13px] font-medium text-text-main outline-none focus:border-primary" />
        <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><AlignLeft className="h-3 w-3" />Subtitle <span className="font-normal">(optional)</span></label>
        <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="will be celebrated on 26-Oct-2026…"
          className="mb-3 w-full rounded-xl border border-border-light bg-bg-base px-3 py-2.5 text-[13px] font-medium text-text-main outline-none focus:border-primary" />
        <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Ruler className="h-3 w-3" />Unit</label>
        <div className="mb-4 flex flex-wrap gap-2">
          {COMMON_UNITS.map((u) => (
            <button key={u} onClick={() => setUnit(u)}
              className={`flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition-colors ${unit === u ? 'border-primary bg-primary/10 text-primary' : 'border-border-light bg-bg-base text-text-muted'}`}><Scale className="h-3 w-3" />{u}</button>
          ))}
          <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="unit"
            className="w-20 rounded-full border border-border-light bg-bg-base px-3 py-1.5 text-[11.5px] font-semibold text-text-main outline-none focus:border-primary" />
        </div>
        {!isEdit && (
          <p className="mb-4 flex items-start gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />All mandal leaders will be added automatically. You just enter Target &amp; Done.
          </p>
        )}
        <button onClick={save} disabled={busy}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary py-3 text-[13px] font-semibold text-white disabled:opacity-60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : isEdit ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create leaderboard'}
        </button>
      </div>
    </div>,
    document.body
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Board detail — data entry grid + share
// ═══════════════════════════════════════════════════════════════════════════
function BoardDetail({ boardId, onBack, onChanged, canEdit, user }) {
  const [, force] = useState(0);
  const rerender = () => force((n) => n + 1);
  const [editBoard, setEditBoard] = useState(false);
  const [addingLeader, setAddingLeader] = useState(false);
  const [newLeader, setNewLeader] = useState('');
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [logging, setLogging] = useState(false);     // "Add seva" modal open
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    const on = () => rerender();
    window.addEventListener('ac-leaderboard-changed', on);
    // Flush any pending debounced save when the board unmounts (user navigates away).
    return () => { window.removeEventListener('ac-leaderboard-changed', on); leaderboardService.flushSaves(); };
  }, []);

  const backWithFlush = () => { leaderboardService.flushSaves(); onBack?.(); };

  const board = leaderboardService.board(boardId);
  const entries = leaderboardService.entriesFor(boardId);
  const t = useMemo(() => boardTotals(entries), [entries]);

  if (!board) {
    return (
      <div className="p-6 text-center text-text-muted">
        <p className="flex items-center justify-center gap-1 text-[13px] font-semibold"><Info className="h-3.5 w-3.5" />Board not found.</p>
        <button onClick={onBack} className="mx-auto mt-3 flex items-center gap-1 text-[12.5px] font-semibold text-primary"><ArrowLeft className="h-3.5 w-3.5" />Back</button>
      </div>
    );
  }

  const setVal = (entryId, field, value) => {
    leaderboardService.updateEntry(entryId, { [field]: num(value) });
  };

  const addLeader = async () => {
    if (!newLeader.trim()) return;
    await leaderboardService.addLeaderToBoard(boardId, newLeader.trim());
    setNewLeader(''); setAddingLeader(false);
  };

  const del = async () => {
    const ok = await confirmDialog({ title: 'Delete this leaderboard?', text: `"${board.title}" and all its entries will be removed.`, confirmText: 'Delete', danger: true });
    if (!ok) return;
    await leaderboardService.deleteBoard(boardId);
    onChanged?.(); onBack();
  };

  const share = async () => {
    setSharing(true);
    try { await shareBoard(board, entries); } finally { setSharing(false); }
  };
  const download = async () => {
    setDownloading(true);
    try { await downloadBoard(board, entries); } finally { setDownloading(false); }
  };

  return (
    <div className="mx-auto max-w-3xl px-3 py-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button onClick={backWithFlush} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-text-muted"><ArrowLeft className="h-3.5 w-3.5" /> Back</button>
        <div className="flex items-center gap-2">
          <button onClick={share} disabled={sharing}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-[11.5px] font-semibold text-white disabled:opacity-60">
            {sharing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />} Share
          </button>
          <button onClick={download} disabled={downloading}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-surface px-3.5 py-2 text-[11.5px] font-semibold text-emerald-700 disabled:opacity-60 dark:text-emerald-300">
            {downloading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Download
          </button>
          {canEdit && (
            <>
              <button onClick={() => setEditBoard(true)} className="rounded-lg border border-border-light p-2 text-text-muted hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>
              <button onClick={del} className="rounded-lg border border-border-light p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950"><Trash2 className="h-3.5 w-3.5" /></button>
            </>
          )}
        </div>
      </div>

      {/* Header card */}
      <div className="overflow-hidden rounded-t-2xl bg-gradient-to-b from-green-800 to-green-700 px-4 py-4 text-center text-white">
        <h2 className="flex items-center justify-center gap-1.5 text-[16px] font-semibold"><Trophy className="h-4 w-4 text-amber-300" />{board.title}</h2>
        {board.subtitle && <p className="mt-0.5 flex items-center justify-center gap-1 text-[11.5px] font-medium text-green-100"><Flower2 className="h-3 w-3 shrink-0" />{board.subtitle}</p>}
      </div>
      {/* Stat row */}
      <div className="grid grid-cols-4 border-x border-border-light bg-surface">
        {[
          { v: String(entries.length), l: 'Karyakartas', c: 'text-blue-600', Icon: Users },
          { v: fmt(t.target), l: 'Target', c: 'text-purple-600', Icon: TargetIcon },
          { v: fmt(t.done), l: 'Done', c: 'text-green-600', Icon: CheckCircle2 },
          { v: fmtPct(t.overall), l: 'Overall', c: 'text-green-600', Icon: Percent },
        ].map((s, i) => (
          <div key={i} className={`py-3 text-center ${i ? 'border-l border-border-light' : ''}`}>
            <div className={`text-[16px] font-semibold ${s.c}`}>{s.v}</div>
            <div className="mt-0.5 flex items-center justify-center gap-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-text-muted"><s.Icon className={`h-3 w-3 ${s.c}`} />{s.l}</div>
          </div>
        ))}
      </div>

      {/* Data entry table */}
      <div className="overflow-hidden rounded-b-2xl border border-border-light">
        <div className="grid grid-cols-[32px_1fr_80px_80px_72px] gap-0 bg-green-800 px-2 py-2 text-[11px] font-semibold text-white">
          <div className="flex items-center justify-center"><Hash className="h-3 w-3" /></div>
          <div className="flex items-center gap-1"><User className="h-3 w-3" />Katyakarta</div>
          <div className="flex items-center justify-center gap-0.5"><TargetIcon className="h-3 w-3" />Target</div>
          <div className="flex items-center justify-center gap-0.5"><CheckCircle2 className="h-3 w-3" />Done</div>
          <div className="flex items-center justify-center"><Percent className="h-3 w-3" /></div>
        </div>
        {entries.map((e, i) => {
          const p = pct(e.done, e.target);
          return (
            <div key={e.id} className={`grid grid-cols-[32px_1fr_80px_80px_72px] items-center gap-0 border-t border-border-light px-2 py-1.5 ${i % 2 ? 'bg-bg-base' : 'bg-surface'}`}>
              <div className="text-center text-[11px] font-semibold text-text-muted"><RankBadge i={i} /></div>
              <div className="pr-2 text-[12.5px] font-semibold text-text-main leading-tight">{e.leaderName}</div>
              <NumCell value={e.target} onCommit={(v) => setVal(e.id, 'target', v)} disabled={!canEdit} />
              <NumCell value={e.done} onCommit={(v) => setVal(e.id, 'done', v)} disabled={!canEdit} />
              <div className={`text-center text-[11.5px] font-semibold ${p === 0 ? 'text-orange-500' : 'text-green-700 dark:text-green-400'}`}>{fmtPct(p)}</div>
            </div>
          );
        })}
        {/* Total */}
        <div className="grid grid-cols-[32px_1fr_80px_80px_72px] items-center gap-0 border-t-2 border-green-700 bg-green-700 px-2 py-2 text-white">
          <div className="flex justify-center"><Sigma className="h-3.5 w-3.5" /></div>
          <div className="text-[13px] font-semibold">TOTAL</div>
          <div className="text-center text-[13px] font-semibold">{fmt(t.target)}</div>
          <div className="text-center text-[13px] font-semibold">{fmt(t.done)}</div>
          <div className="text-center text-[11.5px] font-semibold">{fmtPct(t.overall)}</div>
        </div>
      </div>

      {/* Add seva / History — the "just add, we sum it" entry points. */}
      <div className="mt-3 flex items-center gap-2">
        {canEdit && (
          <button onClick={() => setLogging(true)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary py-3 text-[12.5px] font-semibold text-white active:scale-95">
            <ListPlus className="h-3.5 w-3.5" /> Add seva
          </button>
        )}
        <button onClick={() => setShowHistory((v) => !v)}
          className={`flex items-center justify-center gap-1.5 rounded-lg border px-4 py-3 text-[12.5px] font-semibold active:scale-95 ${showHistory ? 'border-primary bg-primary/10 text-primary' : 'border-border-light bg-surface text-text-main'} ${canEdit ? '' : 'flex-1'}`}>
          <History className="h-3.5 w-3.5" /> History
        </button>
      </div>

      {showHistory && <HistoryPanel boardId={boardId} board={board} canEdit={canEdit} onChanged={rerender} />}

      {logging && (
        <LogBatchModal board={board} entries={entries} user={user}
          onClose={() => setLogging(false)} onCommitted={rerender} />
      )}

      {canEdit && (
        <div className="mt-3">
          {addingLeader ? (
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 shrink-0 text-text-muted" />
              <input value={newLeader} onChange={(e) => setNewLeader(e.target.value)} autoFocus placeholder="New leader name"
                onKeyDown={(e) => e.key === 'Enter' && addLeader()}
                className="flex-1 rounded-xl border border-border-light bg-bg-base px-3 py-2 text-[13px] font-medium text-text-main outline-none focus:border-primary" />
              <button onClick={addLeader} className="rounded-xl bg-primary px-3 py-2 text-white"><Check className="h-4 w-4" /></button>
              <button onClick={() => { setAddingLeader(false); setNewLeader(''); }} className="rounded-xl border border-border-light px-3 py-2 text-text-muted"><X className="h-4 w-4" /></button>
            </div>
          ) : (
            <button onClick={() => setAddingLeader(true)} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-primary">
              <UserPlus className="h-3.5 w-3.5" /> Add leader
            </button>
          )}
        </div>
      )}

      {editBoard && <BoardModal board={board} user={user} onClose={() => setEditBoard(false)} onSaved={() => { setEditBoard(false); onChanged?.(); }} />}
    </div>
  );
}

// Small inline numeric cell, commits on blur / Enter.
function NumCell({ value, onCommit, disabled }) {
  const [v, setV] = useState(value === 0 || value ? String(value) : '');
  useEffect(() => { setV(value === 0 || value ? String(value) : ''); }, [value]);
  if (disabled) {
    return <div className="text-center text-[12.5px] font-semibold text-text-main">{num(value) ? fmt(value) : ''}</div>;
  }
  return (
    <input
      inputMode="decimal" value={v}
      onChange={(e) => setV(e.target.value.replace(/[^\d.]/g, ''))}
      onBlur={() => onCommit(v)}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      placeholder="0"
      className="mx-auto w-[64px] rounded-lg border border-border-light bg-bg-base px-1 py-1.5 text-center text-[12.5px] font-semibold text-text-main outline-none focus:border-primary"
    />
  );
}

const todayStr_ = () => new Date().toISOString().slice(0, 10);
const dayLabel_ = (d) => { try { return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); } catch { return d; } };

// ═══════════════════════════════════════════════════════════════════════════
// Add today's seva — pick a leader, type the amount, Add. Build the day's list,
// then Commit. The app SUMS per leader and ADDS to each running total, so the
// user never calculates "previous + today" by hand. Every line is also logged.
// ═══════════════════════════════════════════════════════════════════════════
function LogBatchModal({ board, entries, onClose, onCommitted, user }) {
  // Draft persistence — the added-but-not-yet-committed lines are saved to
  // localStorage so leaving the app (e.g. to open a calculator) or an app reload
  // never loses them. Keyed per board; cleared only on a successful commit or an
  // explicit Cancel/discard.
  const draftKey = 'ac_lb_draft_' + board.id;
  const loadDraft = () => { try { const v = JSON.parse(localStorage.getItem(draftKey) || 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } };
  const draft0 = loadDraft();

  const [date, setDate] = useState(draft0?.date || todayStr_());
  const [leaderId, setLeaderId] = useState(entries[0]?.leaderId || '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState(Array.isArray(draft0?.lines) ? draft0.lines : []); // { leaderId, leaderName, amount, note }
  const [busy, setBusy] = useState(false);
  const amtRef = useRef(null);

  // Save the draft on every change to the date or the added lines.
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify({ date, lines })); } catch { /* quota / private mode */ }
  }, [date, lines, draftKey]);
  const clearDraft = () => { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } };

  const unit = board.unit || 'Kg';
  const leaderName = (id) => entries.find((e) => String(e.leaderId) === String(id))?.leaderName || '';

  const addLine = () => {
    const a = num(amount);
    if (!leaderId || a <= 0) { alertError('Add a line', 'Pick a leader and enter an amount greater than 0.'); return; }
    setLines((ls) => [...ls, { leaderId, leaderName: leaderName(leaderId), amount: a, note: note.trim() }]);
    setAmount(''); setNote('');
    // Keep the same leader selected is handy when one person has several challans;
    // focus the amount for a fast repeat.
    setTimeout(() => amtRef.current?.focus(), 0);
  };

  const removeLine = (i) => setLines((ls) => ls.filter((_, j) => j !== i));

  // Per-leader batch subtotal + the resulting new running total (old done + batch).
  const perLeader = useMemo(() => {
    const m = {};
    lines.forEach((l) => { m[l.leaderId] = (m[l.leaderId] || 0) + num(l.amount); });
    return Object.keys(m).map((id) => {
      const e = entries.find((x) => String(x.leaderId) === String(id));
      const add = m[id];
      const was = num(e?.done);
      return { leaderId: id, name: leaderName(id), add, was, now: was + add };
    }).sort((a, b) => b.add - a.add);
  }, [lines, entries]);

  const batchTotal = useMemo(() => lines.reduce((s, l) => s + num(l.amount), 0), [lines]);

  const commit = async () => {
    if (!lines.length) return;
    setBusy(true);
    try {
      await leaderboardService.commitLogBatch(board.id, date, lines, user?.name || '');
      clearDraft();
      onCommitted?.();
      onClose();
    } finally { setBusy(false); }
  };

  // Explicit discard — only this and a successful commit clear the saved draft.
  const cancelAndDiscard = async () => {
    if (lines.length && !(await confirmDialog({ title: 'Discard entries?', text: `Discard ${lines.length} unsaved line${lines.length === 1 ? '' : 's'}? This can't be undone.`, confirmText: 'Discard', danger: true }))) return;
    clearDraft();
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-surface shadow-2xl sm:max-w-lg sm:rounded-xl"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} onClick={(e) => e.stopPropagation()}>
        {/* header */}
        <div className="flex items-center justify-between border-b border-border-light px-4 py-3">
          <SectionTitle icon={ListPlus} tone="orange" title="Add seva" sub={`${board.title} · ${unit}`} />
          <button onClick={onClose} className="rounded-full p-1 text-text-muted hover:bg-bg-base"><X className="h-5 w-5" /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-3">
          {/* date */}
          <div>
            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><CalendarDays className="h-3 w-3" />Date</label>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} max={todayStr_()}
                className="w-full rounded-xl border border-border-light bg-bg-base pl-9 pr-3 py-2.5 text-[13px] font-semibold text-text-main outline-none focus:border-primary" />
            </div>
          </div>

          {/* add-line builder */}
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
            <p className="mb-2 flex items-center gap-1 text-[12px] font-semibold text-primary"><Coins className="h-3.5 w-3.5" />Add a challan line</p>
            <div className="space-y-2">
              {/* Tap a leader (stays selected), type the amount, Add. Far faster than a
                  dropdown when logging 20–30 lines — switching leader is a single tap. */}
              <div className="flex flex-wrap gap-1.5">
                {entries.map((e) => {
                  const on = String(leaderId) === String(e.leaderId);
                  return (
                    <button key={e.leaderId} type="button"
                      onClick={() => { setLeaderId(e.leaderId); setTimeout(() => amtRef.current?.focus(), 0); }}
                      className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-colors active:scale-95 ${on ? 'bg-primary text-white shadow' : 'border border-border-light bg-surface text-text-main hover:border-primary'}`}>
                      {on ? <Check className="h-3 w-3" /> : <User className="h-3 w-3" />}{e.leaderName}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-stretch gap-2">
                <div className="relative flex-1">
                  <Scale className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5 text-text-muted" />
                  <input ref={amtRef} inputMode="decimal" value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                    onKeyDown={(e) => { if (e.key === 'Enter') addLine(); }}
                    placeholder={leaderId ? `Amount for ${leaderName(leaderId)} (${unit})` : `Tap a leader first`}
                    className="w-full rounded-xl border border-border-light bg-surface pl-8 pr-3 py-2.5 text-[13px] font-semibold text-text-main outline-none focus:border-primary" />
                </div>
                <button onClick={addLine}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 text-[12.5px] font-semibold text-white active:scale-95">
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="relative">
                <StickyNote className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-text-muted" />
                <input value={note} onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') addLine(); }}
                  placeholder="Note (optional) — e.g. (Tejashbhai)"
                  className="w-full rounded-xl border border-border-light bg-surface pl-8 pr-3 py-2 text-[12px] font-medium text-text-main outline-none focus:border-primary" />
              </div>
            </div>
          </div>

          {/* the day's lines */}
          {lines.length > 0 && (
            <div>
              <p className="mb-1 flex flex-wrap items-center gap-x-1.5 text-[11.5px] font-semibold text-text-muted">
                <span className="inline-flex items-center gap-1"><ListPlus className="h-3 w-3" />{lines.length} line{lines.length === 1 ? '' : 's'} · {fmt(batchTotal)} {unit}</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"><Check className="h-3 w-3" /> saved — safe to leave the app</span>
              </p>
              <div className="divide-y divide-border-light rounded-xl border border-border-light">
                {lines.map((l, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2">
                    <User className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-text-main">{l.leaderName}
                      {l.note && <span className="ml-1 font-normal text-text-muted">· {l.note}</span>}</span>
                    <span className="shrink-0 text-[12.5px] font-semibold text-text-main">{fmt(l.amount)} {unit}</span>
                    <button onClick={() => removeLine(i)} className="shrink-0 rounded-lg p-1 text-text-muted hover:bg-bg-base hover:text-red-500"><X className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* preview of resulting totals — the "we do the maths" reassurance */}
          {perLeader.length > 0 && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-50 p-3 dark:bg-emerald-950/30">
              <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300"><TrendingUp className="h-3.5 w-3.5" /> New totals after commit</p>
              <div className="space-y-1">
                {perLeader.map((r) => (
                  <div key={r.leaderId} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="flex min-w-0 flex-1 items-center gap-1 truncate font-semibold text-text-main"><User className="h-3 w-3 shrink-0 text-text-muted" />{r.name}</span>
                    <span className="shrink-0 font-semibold text-text-muted">{fmt(r.was)} <span className="text-emerald-600">+ {fmt(r.add)}</span> = <span className="font-semibold text-text-main">{fmt(r.now)}</span> {unit}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* footer */}
        <div className="flex items-center gap-2 border-t border-border-light p-3">
          <button onClick={cancelAndDiscard} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-light py-3 text-[12.5px] font-semibold text-text-muted"><X className="h-3.5 w-3.5" />Cancel</button>
          <button onClick={commit} disabled={busy || !lines.length}
            className="flex flex-[1.6] items-center justify-center gap-1.5 rounded-lg bg-primary py-3 text-[12.5px] font-semibold text-white disabled:opacity-50">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {busy ? 'Saving…' : `Commit ${lines.length ? `· +${fmt(batchTotal)} ${unit}` : ''}`}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Day-wise history — every committed day, its total and per-leader breakdown.
// ═══════════════════════════════════════════════════════════════════════════
function HistoryPanel({ boardId, board, canEdit, onChanged }) {
  const logs = leaderboardService.logsFor(boardId);
  const unit = board.unit || 'Kg';

  // Group by date (newest first), then per leader within the day.
  const byDay = useMemo(() => {
    const days = {};
    logs.forEach((l) => {
      const d = String(l.date || l.createdOn || '').slice(0, 10);
      if (!days[d]) days[d] = { date: d, total: 0, lines: [] };
      days[d].total += num(l.amount);
      days[d].lines.push(l);
    });
    return Object.values(days).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [logs]);

  const del = async (log) => {
    const ok = await confirmDialog({ title: 'Remove this line?', text: `${log.leaderName}: ${fmt(log.amount)} ${unit}${log.note ? ' · ' + log.note : ''} will be removed and subtracted from the total.`, confirmText: 'Remove', danger: true });
    if (!ok) return;
    await leaderboardService.deleteLog(log.id);
    onChanged?.();
  };

  if (!logs.length) {
    return (
      <div className="mt-3 rounded-xl border border-dashed border-border-light py-10 text-center">
        <IconTile icon={History} tone="slate" size="lg" className="mx-auto" />
        <p className="mt-2 text-[13px] font-semibold text-text-main">No seva logged yet</p>
        <p className="mt-1 flex items-center justify-center gap-1 text-[11.5px] text-text-muted"><ListPlus className="h-3 w-3 shrink-0" />Use “Add seva” to log the day's challans — the history builds here.</p>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3">
      <SectionTitle icon={History} tone="blue" title="Day-wise history" sub={`${byDay.length} day${byDay.length === 1 ? '' : 's'} logged`} />
      {byDay.map((day) => (
        <div key={day.date} className="overflow-hidden rounded-xl border border-border-light">
          <div className="flex items-center justify-between bg-bg-base px-3 py-2">
            <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-text-main"><CalendarDays className="h-3.5 w-3.5 text-primary" /> {dayLabel_(day.date)}</span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary"><TrendingUp className="h-3 w-3" />+{fmt(day.total)} {unit}</span>
          </div>
          <div className="divide-y divide-border-light">
            {day.lines.map((l) => (
              <div key={l.id} className="flex items-center gap-2 px-3 py-2">
                <User className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-text-main">{l.leaderName}
                  {l.note && <span className="ml-1 font-normal text-text-muted">· {l.note}</span>}</span>
                <span className="shrink-0 text-[12.5px] font-semibold text-text-main">{fmt(l.amount)} {unit}</span>
                {canEdit && (
                  <button onClick={() => del(l)} title="Remove line" className="shrink-0 rounded-lg p-1 text-text-muted hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"><Trash2 className="h-3.5 w-3.5" /></button>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Main page — board list
// ═══════════════════════════════════════════════════════════════════════════
export default function LeaderboardPage({ user }) {
  const canEdit = isAdminRole(user);
  const [, force] = useState(0);
  const rerender = () => force((n) => n + 1);
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    leaderboardService.refresh();
    const on = () => rerender();
    window.addEventListener('ac-leaderboard-changed', on);
    window.addEventListener('ac-data-refreshed', () => leaderboardService.refresh());
    return () => window.removeEventListener('ac-leaderboard-changed', on);
  }, []);

  const { boards } = leaderboardService.getState();

  if (openId) {
    return <BoardDetail boardId={openId} user={user} canEdit={canEdit}
      onBack={() => setOpenId(null)} onChanged={() => rerender()} />;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-5">
      <div className="mb-4 flex items-center justify-between">
        <PageTitle emoji="🏆" title="Leaderboard" />
        {canEdit && (
          <button onClick={() => setCreating(true)} className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> New
          </button>
        )}
      </div>
      <p className="mb-5 flex items-center gap-1.5 text-[11.5px] font-medium text-text-muted"><Users className="h-3.5 w-3.5" />Adajan Mandal · <TrendingUp className="h-3.5 w-3.5" />progress board for every seva</p>

      {boards.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-light py-14 text-center">
          <IconTile icon={Trophy} tone="amber" size="lg" className="mx-auto" />
          <p className="mt-3 text-[13px] font-semibold text-text-main">No leaderboards yet</p>
          <p className="mt-1 text-[11.5px] text-text-muted">{canEdit ? 'Tap “New” to create one — the 17 leaders are added for you.' : 'Nothing to show yet.'}</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {boards.map((b) => {
            const t = boardTotals(leaderboardService.entriesFor(b.id));
            return (
              <button key={b.id} onClick={() => setOpenId(b.id)}
                className="group overflow-hidden rounded-xl border border-border-light bg-surface text-left transition-shadow hover:shadow-md">
                <div className="bg-gradient-to-b from-green-800 to-green-700 px-4 py-3 text-white">
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold leading-snug"><Trophy className="h-3.5 w-3.5 shrink-0 text-amber-300" />{b.title}</div>
                  {b.subtitle && <div className="mt-0.5 line-clamp-1 text-[11px] font-medium text-green-100">{b.subtitle}</div>}
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-text-muted"><TargetIcon className="h-3 w-3" />Done / Target</div>
                    <div className="text-[13px] font-semibold text-text-main">{fmt(t.done)} / {fmt(t.target)} <span className="text-[11px] font-medium text-text-muted">{b.unit || 'Kg'}</span></div>
                    <div className="mt-0.5 flex items-center gap-1 text-[10.5px] text-text-muted"><Users className="h-3 w-3" />{t.count} karyakartas</div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1 text-[10px] font-semibold uppercase text-text-muted"><Percent className="h-3 w-3" />Overall</div>
                    <div className={`text-[17px] font-semibold ${t.overall === 0 ? 'text-orange-500' : 'text-green-600'}`}>{fmtPct(t.overall)}</div>
                  </div>
                </div>
                {/* progress bar */}
                <div className="h-1.5 w-full bg-bg-base">
                  <div className="h-full bg-green-500" style={{ width: `${Math.min(100, t.overall)}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {creating && <BoardModal user={user} onClose={() => setCreating(false)} onSaved={(id) => { setCreating(false); setOpenId(id); }} />}
    </div>
  );
}
