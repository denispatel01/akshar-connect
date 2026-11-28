// Build a human-readable, DATE-WISE .txt of the app's exception log (and recent
// activity) and download it — convenient to hand over when reporting an issue.
import { dataService } from '../services/dataService';

const dayKey = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? 'unknown date' : d.toISOString().slice(0, 10); };
const timeOf = (iso) => { const d = new Date(iso); return isNaN(d.getTime()) ? String(iso || '') : d.toLocaleString('en-IN'); };

function groupByDay(rows, tsField) {
  const map = {};
  rows.forEach(r => { const k = dayKey(r[tsField]); (map[k] || (map[k] = [])).push(r); });
  return map;
}

export async function downloadLogsTxt() {
  const errRes = await dataService.getErrorLog({ status: 'all', limit: 1000 }).catch(() => ({ errors: [] }));
  const errors = (errRes && errRes.errors) || [];
  let activity = [];
  try { activity = await dataService.getActivity({ limit: 1000 }); } catch { /* ignore */ }

  const lines = [];
  lines.push('AKSHAR CONNECT — LOGS (date-wise)');
  lines.push(`Generated: ${new Date().toLocaleString('en-IN')}`);
  lines.push(`Exceptions: ${errors.length}${errRes && errRes.open != null ? ` (open: ${errRes.open})` : ''}  ·  Activity rows: ${activity.length}`);
  lines.push('='.repeat(72));

  lines.push('\n### EXCEPTIONS / ERRORS ###');
  if (!errors.length) lines.push('  (none)');
  else {
    const byDay = groupByDay(errors, 'time');
    Object.keys(byDay).sort().reverse().forEach(day => {
      lines.push(`\n— ${day} —`);
      byDay[day].forEach(e => {
        lines.push(`  [${timeOf(e.time)}] ${e.status === 'resolved' ? '(resolved) ' : ''}${e.message || ''}`);
        if (e.page) lines.push(`      page: ${e.page}`);
        if (e.user || e.mobile) lines.push(`      user: ${e.user || ''} ${e.mobile ? '(' + e.mobile + ')' : ''}`);
        if (e.ua) lines.push(`      device: ${e.ua}`);
        if (e.stack) lines.push(`      stack: ${String(e.stack).replace(/\s+/g, ' ').slice(0, 500)}`);
      });
    });
  }

  lines.push('\n\n### ACTIVITY (recent) ###');
  if (!activity.length) lines.push('  (none)');
  else {
    const byDay = groupByDay(activity, 'time');
    Object.keys(byDay).sort().reverse().forEach(day => {
      lines.push(`\n— ${day} —`);
      byDay[day].forEach(a => lines.push(`  [${timeOf(a.time)}] ${a.actor || a.user || ''} · ${a.action || ''}${a.target ? ' · ' + a.target : ''}${a.detail ? ' · ' + a.detail : ''}`));
    });
  }

  const text = lines.join('\n');
  try {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `akshar-connect-logs-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  } catch { /* ignore */ }
  return text;
}
