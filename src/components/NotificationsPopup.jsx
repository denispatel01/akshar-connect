import React, { useEffect, useMemo, useState } from 'react';
import { shortName } from '../utils/names';
import { createPortal } from 'react-dom';
import { Bell, BellOff, X, Cake, MessageSquare, CalendarClock, CalendarDays, PhoneCall, UserPlus, Megaphone, Check, Clock, Info, ExternalLink, PartyPopper, Gift, Hourglass, Users } from 'lucide-react';
import { IconTile, SectionTitle, ListCard, ListRow, ActionPill } from './Kit';
import { dataService } from '../services/dataService';
import { hasAnyTag } from '../services/devoteeSchema';
import { isBirthdayToday, upcomingBirthdays, birthdayDate } from '../utils/birthdays';

const fmtWhen = (iso) => {
  try {
    const d = new Date(iso); const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    return sameDay
      ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
      : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch { return ''; }
};

const contactedF = (f) => !!(f && (f.call || f.inPerson || f.message || f.outcome));

// Announcements are free text (no stored route), so infer where a tap should land
// from the title + body. Returns { page, options } or null (no obvious target).
function routeForAnnouncement(a) {
  const s = `${a?.title || ''} ${a?.body || ''}`.toLowerCase();
  const has = (...words) => words.some((w) => s.includes(w));
  if (has('vato', 'વાત')) return { page: 'vato' };
  if (has('swadhyay', 'સ્વાધ્યાય')) return { page: 'swadhyay' };
  if (has('birthday', 'janmadin', 'જન્મદિવસ', 'bday')) return { page: 'devotees', options: { devoteesPreset: 'birthdays' } };
  if (has('bus seva', 'bus')) return { page: 'bus' };
  if (has('follow-up', 'followup', 'follow up')) return { page: 'followups' };
  if (has('feed')) return { page: 'feed' };
  if (has('calendar', 'purnima', 'sabha', 'event', 'seva', 'utsav', 'festival')) return { page: 'calendar' };
  return null;
}

function waWish(d) {
  const num = String(d.whatsapp || d.mobile || '').replace(/\D/g, '');
  if (!num) return '';
  const to = num.length === 10 ? '91' + num : num;
  const txt = encodeURIComponent(`Jai Swaminarayan ${d.firstName || d.name || ''}! 🎂 Wishing you a very happy birthday. 🙏`);
  return `https://wa.me/${to}?text=${txt}`;
}

// Shown once per day on app open when there is something worth surfacing.
export default function NotificationsPopup({ user, onNavigate }) {
  const canManage = user?.role === 'Admin' || user?.role === 'Sevak';
  // Push notifications = announcements, newest first (the backend already sorts
  // desc and caps at 50). We show the FULL list — this is the notification feed.
  const [announcements, setAnnouncements] = useState(() => (dataService.getCachedAnnouncements() || []));
  // Per-device "read" set — a notification the user marked as read is hidden now and
  // on every future open (so ~3 pushes/day don't pile up endlessly).
  const [readIds, setReadIds] = useState(() => dataService.getReadNotifIds());
  const markRead = (a) => {
    dataService.markNotificationRead(a);
    setReadIds(new Set([...readIds, String(a.id)]));
  };
  // Refresh announcements in the background (and when a push arrives while open).
  useEffect(() => {
    let alive = true;
    const load = () => dataService.getAnnouncements().then(list => { if (alive) setAnnouncements(list || []); }).catch(() => {});
    load();
    const onPush = () => load();
    window.addEventListener('ac-push-received', onPush);
    return () => { alive = false; window.removeEventListener('ac-push-received', onPush); };
  }, []);
  // Only show push notifications the user hasn't marked as read.
  const unreadAnnouncements = useMemo(() => (announcements || []).filter(a => !readIds.has(String(a.id))), [announcements, readIds]);
  // Read devotees now (from cache) and again when the background bootstrap lands
  // (`ac-data-refreshed`) — a cold start with an empty cache would otherwise have
  // nothing to show at the moment we decide whether to auto-open.
  const [devotees, setDevotees] = useState(() => dataService.getDevotees());
  useEffect(() => {
    const onRefresh = () => setDevotees(dataService.getDevotees());
    window.addEventListener('ac-data-refreshed', onRefresh);
    return () => window.removeEventListener('ac-data-refreshed', onRefresh);
  }, []);
  const today = useMemo(() => devotees.filter(d => isBirthdayToday(d.dob)), [devotees]);
  const soon = useMemo(
    () => upcomingBirthdays(devotees, 7).filter(x => !x.info?.isToday).slice(0, 12),
    [devotees]
  );

  // Pending follow-ups on upcoming events (staff only). Pending must be counted
  // over the EVENT'S AUDIENCE (devotees matching its tags), not the whole
  // directory — otherwise an event tagged for 54 people showed ~531 pending
  // (total devotees minus a few contacted). Mirrors FollowupsPage's audience.
  const pendingEvents = useMemo(() => {
    if (!canManage) return [];
    const todayISO = new Date().toISOString().slice(0, 10);
    // Dedupe by id so duplicate records don't inflate the count.
    const seen = new Set();
    const uniqueDevotees = devotees.filter(d => (seen.has(d.id) ? false : (seen.add(d.id), true)));
    return dataService.getEvents()
      .filter(ev => (ev.date || '') >= todayISO)
      .map(ev => {
        const tags = String(ev.tags || '').split('|').map(s => s.trim()).filter(Boolean);
        const audience = tags.length ? uniqueDevotees.filter(d => hasAnyTag(d, tags)) : uniqueDevotees;
        const fmap = {};
        dataService.getFollowupsForEvent(ev.id).forEach(f => { fmap[f.devoteeId] = f; });
        const pending = audience.reduce((n, d) => n + (contactedF(fmap[d.id]) ? 0 : 1), 0);
        return { ev, pending };
      })
      .filter(x => x.pending > 0)
      .sort((a, b) => (a.ev.date || '').localeCompare(b.ev.date || ''))
      .slice(0, 5);
  }, [devotees, canManage]);

  // Devotees added in the last 7 days (staff only).
  const newDevotees = useMemo(() => {
    if (!canManage) return [];
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return devotees
      .filter(d => { const t = Date.parse(d.createdOn || ''); return !isNaN(t) && t >= cutoff; })
      .sort((a, b) => Date.parse(b.createdOn) - Date.parse(a.createdOn));
  }, [devotees, canManage]);

  const hasItems = unreadAnnouncements.length > 0 || today.length > 0 || soon.length > 0 || pendingEvents.length > 0 || newDevotees.length > 0;
  // A notification panel that slides in from the right. It opens two ways:
  // 1. The header bell (`ac-open-notifications`) — any time, on demand.
  // 2. Automatically on app open, once per day, when there is something worth
  //    surfacing (birthdays, pending follow-ups, unread pushes, new devotees).
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener('ac-open-notifications', onOpen);
    return () => window.removeEventListener('ac-open-notifications', onOpen);
  }, []);

  // Auto-open once per day. Gated on `hasItems` so we never pop an empty panel;
  // a per-day date stamp in localStorage means it shows at most once each day,
  // however many times the app is opened. Runs after `hasItems` flips true (which
  // may be after the background bootstrap populates devotees/announcements).
  useEffect(() => {
    if (!hasItems) return;
    const KEY = 'ac_notif_autoshown';
    const todayStr = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(KEY) === todayStr) return;
      localStorage.setItem(KEY, todayStr);
    } catch { /* private mode — just show it */ }
    setOpen(true);
  }, [hasItems]);

  const close = () => setOpen(false);
  // Tap a notification → close the panel and jump to the relevant module.
  const go = (page, options) => { if (!onNavigate) return; setOpen(false); onNavigate(page, options); };

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-stretch justify-end bg-black/40 backdrop-blur-[1px]"
      onClick={close} style={{ animation: 'ntfFade .2s ease-out' }}>
      <div className="flex h-full w-full max-w-md flex-col overflow-hidden bg-surface shadow-2xl sm:rounded-l-3xl"
        onClick={e => e.stopPropagation()} style={{ animation: 'ntfSlide .25s cubic-bezier(.22,1,.36,1)' }}>
        <div className="flex items-center justify-between border-b border-border-light px-4 py-3">
          <SectionTitle icon={Bell} tone="orange" title="Notifications" sub={hasItems ? 'Newest first' : 'All caught up'} />
          <button onClick={close} className="grid h-8 w-8 place-items-center rounded-lg text-text-muted hover:bg-bg-base"><X className="h-4 w-4" /></button>
        </div>

        <div className="overflow-y-auto p-4 space-y-4">
          {!hasItems && (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-text-muted">
              <IconTile icon={BellOff} tone="slate" size="lg" />
              <p className="text-[12.5px] font-semibold">No notifications yet.</p>
              <p className="flex items-center gap-1 text-[11px]"><Info className="h-3 w-3" /> Push notifications will appear here, newest first.</p>
            </div>
          )}
          {unreadAnnouncements.length > 0 && (
            <div className="space-y-2">
              <SectionTitle icon={Megaphone} tone="amber" title="Push notifications" right={<span className="text-[11px] font-semibold text-text-muted">{unreadAnnouncements.length}</span>} />
              <ListCard>
                {unreadAnnouncements.map(a => {
                  const route = routeForAnnouncement(a);
                  return (
                  <div key={a.id}
                    onClick={route ? () => go(route.page, route.options) : undefined}
                    role={route ? 'button' : undefined} tabIndex={route ? 0 : undefined}
                    className={`flex items-start gap-2.5 px-3 py-2.5 ${route ? 'cursor-pointer transition-colors hover:bg-surface-hover' : ''}`}>
                    <IconTile icon={Megaphone} tone="amber" size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[12.5px] font-semibold text-text-main">{a.title}</p>
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] text-text-muted"><Clock className="h-3 w-3" />{fmtWhen(a.createdOn)}</span>
                      </div>
                      {a.body && <p className="mt-0.5 whitespace-pre-wrap text-[12px] text-text-main/90">{a.body}</p>}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        {route ? <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300"><ExternalLink className="h-3 w-3" /> Tap to open</span> : <span />}
                        <ActionPill tone="green" icon={Check} onClick={() => markRead(a)}>Mark as read</ActionPill>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </ListCard>
            </div>
          )}

          {today.length > 0 && (
            <div className="space-y-2">
              <SectionTitle icon={Cake} tone="pink" title="Birthdays today" right={<span className="text-[11px] font-semibold text-text-muted">{today.length}</span>} />
              <ListCard>
                {today.map(d => {
                  const wa = waWish(d);
                  return (
                    <div key={d.id} role="button" tabIndex={0}
                      onClick={() => go('devotees', { openDevoteeId: d.id })}
                      className="flex cursor-pointer items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-surface-hover">
                      <IconTile icon={Cake} tone="pink" size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium text-text-main">{shortName(d)}</span>
                        <span className="flex items-center gap-1 text-[11px] text-text-muted"><PartyPopper className="h-3 w-3" /> Birthday today</span>
                      </span>
                      {wa && <ActionPill tone="green" icon={MessageSquare} href={wa} target="_blank">Wish</ActionPill>}
                    </div>
                  );
                })}
              </ListCard>
            </div>
          )}

          {soon.length > 0 && (
            <div className="space-y-2">
              <SectionTitle icon={CalendarClock} tone="purple" title="Coming up this week" right={<span className="text-[11px] font-semibold text-text-muted">{soon.length}</span>} />
              <ListCard>
                {soon.map(({ devotee, info }) => (
                  <ListRow key={devotee.id} icon={Gift} tone="purple"
                    onClick={() => go('devotees', { devoteesPreset: 'upcomingBirthdays', openDevoteeId: devotee.id })}
                    title={shortName(devotee)}
                    right={<span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-text-muted"><CalendarDays className="h-3 w-3" />{birthdayDate(info)}</span>} />
                ))}
              </ListCard>
            </div>
          )}

          {pendingEvents.length > 0 && (
            <div className="space-y-2">
              <SectionTitle icon={PhoneCall} tone="teal" title="Pending follow-ups" right={<span className="text-[11px] font-semibold text-text-muted">{pendingEvents.length}</span>} />
              <ListCard>
                {pendingEvents.map(({ ev, pending }) => (
                  <ListRow key={ev.id} icon={CalendarDays} tone="teal"
                    onClick={() => go('followups')}
                    title={ev.title}
                    sub={<span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{ev.date}</span>}
                    right={<span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#FDF3E8] px-2 py-0.5 text-[10.5px] font-semibold text-[#B75B12] dark:bg-orange-500/15 dark:text-orange-300"><Hourglass className="h-3 w-3" />{pending} pending</span>} />
                ))}
              </ListCard>
            </div>
          )}

          {newDevotees.length > 0 && (
            <div className="space-y-2">
              <SectionTitle icon={UserPlus} tone="green" title="New devotees" sub="Last 7 days" right={<span className="text-[11px] font-semibold text-text-muted">{newDevotees.length}</span>} />
              <ListCard>
                {newDevotees.slice(0, 8).map((d) => (
                  <ListRow key={d.id} icon={UserPlus} tone="green"
                    onClick={() => go('devotees', { openDevoteeId: d.id })}
                    title={shortName(d)}
                    right={<span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-text-muted"><Clock className="h-3 w-3" />{String(d.createdOn || '').slice(0, 10)}</span>} />
                ))}
              </ListCard>
              {newDevotees.length > 8 && (
                <p className="flex items-center justify-center gap-1 text-[11px] text-text-muted text-center"><Users className="h-3 w-3" />+{newDevotees.length - 8} more</p>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-border-light p-3">
          <button onClick={close} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary py-2.5 text-[13px] font-semibold text-white hover:bg-primary-hover">
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </div>
      </div>

      <style>{`
        @keyframes ntfFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes ntfSlide { from { transform: translateX(100%); opacity: .4 } to { transform: translateX(0); opacity: 1 } }
      `}</style>
    </div>,
    document.body
  );
}
