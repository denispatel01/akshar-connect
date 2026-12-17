// Shared follow-up "drive" maths for the Basic screens (Home + Follow-up), so both
// always show the same numbers. A drive = one event; its people are the devotees
// matching the event's tags (or added manually), plus external (EXT-) entries.
import { dataService } from '../services/dataService';
import { hasAnyTag } from '../services/devoteeSchema';
import { isScopedUser, karyakartaNameMatches } from './myDevotees';

export const DEFAULT_OUTCOMES = ['Coming', 'Maybe', 'Not Coming', 'Call not received'];
export const parseList = (v) => (Array.isArray(v) ? v : String(v || '').split('|')).map(s => String(s).trim()).filter(Boolean);
export const isContacted = (f) => !!(f && (f.call || f.inPerson || f.message || f.outcome));

// Positive / negative / neutral tone for an outcome label (custom ones included).
export function outcomeTone(o) {
  const s = String(o || '').toLowerCase();
  if (!s) return 'none';
  if (/not coming|not interested|no\b|cancel/.test(s)) return 'bad';
  if (/not received|unable|did not|no answer|busy|switched/.test(s)) return 'muted';
  if (/maybe|later|pending/.test(s)) return 'warn';
  return 'good';
}
export const TONE_CLS = {
  good: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900',
  warn: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900',
  bad: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900',
  muted: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  none: 'bg-surface text-text-muted border-border-light',
};
export const TONE_EMOJI = { good: '✅', warn: '🤔', bad: '❌', muted: '📵', none: '' };

// Build one drive for the given (already scoped) devotee list.
export function buildDrive(ev, mine, user) {
  const fups = dataService.getFollowupsForEvent(ev.id) || [];
  const fmap = {}; fups.forEach(f => { fmap[f.devoteeId] = f; });
  const tags = parseList(ev.tags);
  const people = mine.filter(d => fmap[d.id]?.manual || hasAnyTag(d, tags));
  fups.filter(f => String(f.devoteeId).startsWith('EXT-'))
    .filter(f => !isScopedUser(user) || karyakartaNameMatches(user, f.extKaryakarta))
    .forEach(f => people.push({ id: f.devoteeId, name: f.extName || 'External entry', mobile: f.extMobile || '', whatsapp: f.extMobile || '', external: true, type: 'Primary', area: '' }));
  const byOutcome = {};
  let done = 0;
  people.forEach(d => { const f = fmap[d.id]; if (isContacted(f)) done++; if (f?.outcome) byOutcome[f.outcome] = (byOutcome[f.outcome] || 0) + 1; });
  const byName = (a, b) => (a.type === 'Primary' ? 0 : 1) - (b.type === 'Primary' ? 0 : 1) || String(a.name).localeCompare(String(b.name));
  const pending = people.filter(d => !isContacted(fmap[d.id])).sort(byName);
  const contacted = people.filter(d => isContacted(fmap[d.id])).sort(byName);
  const outcomes = parseList(ev.outcomes);
  return { ev, fmap, people, total: people.length, done, pending, contacted, byOutcome, outcomes: outcomes.length ? outcomes : DEFAULT_OUTCOMES };
}

// A finished event with no follow-up records is a record (e.g. imported
// attendance), not a calling drive — keep it out of the Basic drive lists.
export const isDriveEvent = (ev) => !(String(ev.status || '').toLowerCase() === 'completed'
  && !(dataService.getFollowupsForEvent(ev.id) || []).length);

// All drive events, newest first.
export const eventsNewestFirst = () => [...(dataService.getEvents() || [])]
  .filter(isDriveEvent)
  .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

// The "live" drive: latest event from the last ~45 days onward, else the newest.
export function liveEvent() {
  const evs = eventsNewestFirst();
  const cutoff = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
  return evs.find(e => String(e.date || '') >= cutoff) || evs[0] || null;
}
