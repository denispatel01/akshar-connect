import React, { useMemo, useState } from 'react';
import PageTitle from '../components/PageTitle';
import { Phone, ShieldCheck, Shield, Lock, KeyRound, Check, AlertCircle, UserCircle, Pencil, Bell, BellRing, User, IdCard, Settings, Info, Save, Loader2, Hash, Smartphone } from 'lucide-react';
import { SectionTitle, ListCard, ListRow } from '../components/Kit';
import { dataService } from '../services/dataService';
import PinDigitInput from '../components/PinDigitInput';
import { enablePush, pushPermission } from '../services/pushService';

export default function AccountPage({ user, setActivePage }) {
  // The devotee record that belongs to this account (matched by devoteeId, else mobile).
  const myDevotee = useMemo(() => {
    const list = dataService.getDevotees();
    if (user?.devoteeId) return list.find(d => d.id === user.devoteeId) || null;
    return list.find(d => String(d.mobile) === String(user?.mobile)) || null;
  }, [user]);

  const openMyProfile = () => {
    if (myDevotee) setActivePage?.('devotees', { openDevoteeId: myDevotee.id });
  };

  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);   // { type: 'ok'|'err', text }

  const initials = (user?.name || 'D').split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase();

  const savePassword = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (pw.length < 4) return setMsg({ type: 'err', text: 'Password must be at least 4 characters.' });
    if (pw !== pw2) return setMsg({ type: 'err', text: 'Passwords do not match.' });
    setBusy(true);
    try {
      await dataService.changeMyCredentials({ password: pw });
      setPw(''); setPw2('');
      setMsg({ type: 'ok', text: 'Password updated. Use it next time you sign in.' });
    } catch (err) {
      setMsg({ type: 'err', text: err.message || 'Could not update password.' });
    } finally { setBusy(false); }
  };

  const savePin = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (pin.length !== 6) return setMsg({ type: 'err', text: 'PIN must be exactly 6 digits.' });
    if (pin !== pin2) return setMsg({ type: 'err', text: 'PINs do not match.' });
    setBusy(true);
    try {
      await dataService.changeMyCredentials({ pin });
      setPin(''); setPin2('');
      setMsg({ type: 'ok', text: 'PIN updated.' });
    } catch (err) {
      setMsg({ type: 'err', text: err.message || 'Could not update PIN.' });
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 sm:px-6">
      <PageTitle emoji="👤" title="My Account" sub={<>Your profile and sign-in settings.</>} />

      {/* ── Section 1 · My Details ───────────────────────────────────────── */}
      <section className="mt-6">
        <SectionTitle icon={IdCard} tone="orange" title="My Details" sub="Who you are signed in as" className="mb-3" />
        <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2">
          {/* Identity */}
          <div className="rounded-xl border border-border-light bg-surface">
            <div className="flex items-center gap-3 border-b border-border-light p-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-[15px] font-semibold text-white">{initials}</div>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-[14px] font-semibold text-text-main"><User className="h-3.5 w-3.5 text-text-muted" /> {user?.name || 'Devotee'}</p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-[10.5px] font-semibold text-primary">
                  <ShieldCheck className="h-3 w-3" /> {user?.role || 'Devotee'}
                </span>
              </div>
            </div>
            <div className="divide-y divide-border-light">
              <ListRow icon={User} tone="orange" title={user?.name || 'Devotee'} sub="Name" />
              <ListRow icon={Phone} tone="green" title={<>+91 {user?.mobile || '—'}</>} sub="Mobile" />
              <ListRow icon={Shield} tone="purple" title={user?.role || 'Devotee'} sub="Role" />
            </div>
          </div>

          {/* My devotee profile */}
          <div className="flex flex-col rounded-xl border border-border-light bg-surface p-4">
            <SectionTitle icon={UserCircle} tone="blue" title="My Profile" sub="Your devotee record" />
            {myDevotee ? (
              <>
                <p className="mt-2 flex flex-1 items-start gap-1.5 text-[12px] text-text-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Your devotee record — view your full details and edit your profile.</p>
                <ListCard className="mt-3">
                  <ListRow icon={Pencil} tone="orange" title="View / Edit My Profile" sub="Open your full devotee profile" onClick={openMyProfile} />
                </ListCard>
              </>
            ) : (
              <p className="mt-2 flex items-start gap-1.5 text-[12px] text-text-muted">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>No devotee record is linked to your mobile number. Ask an admin to add you to the directory with this mobile ({user?.mobile || '—'}) to enable your profile.</span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ── Section 2 · Account Settings ─────────────────────────────────── */}
      <section className="mt-7">
        <SectionTitle icon={Settings} tone="purple" title="Account Settings" sub="Notifications, password and PIN" className="mb-3" />

        {msg && (
          <div className={`mb-3 flex items-center gap-2 rounded-xl border p-3 text-[12px] font-semibold ${msg.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300' : 'border-red-200 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300'}`}>
            {msg.type === 'ok' ? <Check className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
            {msg.text}
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {/* Notifications */}
          <NotificationCard user={user} />

          {/* Change password */}
          <form onSubmit={savePassword} className="space-y-3 rounded-xl border border-border-light bg-surface p-4">
            <SectionTitle icon={Lock} tone="orange" title="Change Password" sub="Used to sign in on the web" />
            <div className="space-y-2.5">
              <label className="block">
                <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><KeyRound className="h-3 w-3" /> New password</span>
                <input type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="New password"
                  className="w-full rounded-lg border border-border-light bg-bg-base px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
              </label>
              <label className="block">
                <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><ShieldCheck className="h-3 w-3" /> Confirm new password</span>
                <input type="password" value={pw2} onChange={e => setPw2(e.target.value)} placeholder="Confirm new password"
                  className="w-full rounded-lg border border-border-light bg-bg-base px-3 py-2 text-[12.5px] text-text-main outline-none focus:border-primary" />
              </label>
            </div>
            <button type="submit" disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-hover disabled:opacity-50">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {busy ? 'Saving…' : 'Update Password'}
            </button>
          </form>

          {/* Change PIN */}
          <form onSubmit={savePin} className="space-y-3 rounded-xl border border-border-light bg-surface p-4">
            <SectionTitle icon={KeyRound} tone="teal" title="Change 6-Digit PIN" sub="Quick sign-in on this device" />
            <div className="space-y-2.5">
              <div>
                <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><Hash className="h-3 w-3" /> New PIN</span>
                <PinDigitInput length={6} value={pin} onChange={setPin} masked />
              </div>
              <div>
                <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-text-muted"><ShieldCheck className="h-3 w-3" /> Confirm PIN</span>
                <PinDigitInput length={6} value={pin2} onChange={setPin2} masked />
              </div>
            </div>
            <button type="submit" disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-hover disabled:opacity-50">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {busy ? 'Saving…' : 'Update PIN'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

// Enable / status card for push notifications. The "Enable" button is what makes
// iOS show the permission prompt (it requires a user gesture), and it registers
// the device token for push.
function NotificationCard({ user }) {
  const [perm, setPerm] = React.useState(() => pushPermission());
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState('');

  const enable = async () => {
    setBusy(true); setMsg('');
    const res = await enablePush(user);
    setPerm(pushPermission());
    const map = {
      granted: '✅ Notifications are on for this device.',
      denied: '🔕 Blocked. Enable notifications for this app in your browser/phone settings, then try again.',
      dismissed: 'You dismissed the prompt. Tap Enable to try again.',
      unsupported: 'This device/browser can’t receive push here. On iPhone, open the app from your Home Screen icon (Add to Home Screen first).',
      unconfigured: 'Push isn’t configured yet.',
      error: 'Something went wrong. Please try again.',
    };
    setMsg(map[res] || '');
    setBusy(false);
  };

  const on = perm === 'granted';
  return (
    <div className="space-y-3 rounded-xl border border-border-light bg-surface p-4">
      <SectionTitle icon={Bell} tone="amber" title="Notifications" sub="Mandal announcements" />
      <p className="flex items-start gap-1.5 text-[12px] text-text-muted"><BellRing className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Get announcements from the Mandal as notifications on this device.</p>
      {on ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[12px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
          <Check className="h-4 w-4" /> Notifications are enabled on this device.
        </div>
      ) : (
        <button onClick={enable} disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-primary-hover disabled:opacity-60">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bell className="h-3.5 w-3.5" />} {busy ? 'Enabling…' : 'Enable Notifications'}
        </button>
      )}
      {msg && <p className="flex items-start gap-1.5 text-[11.5px] font-semibold text-text-muted"><Info className="mt-0.5 h-3 w-3 shrink-0" /> {msg}</p>}
      <p className="flex items-start gap-1.5 text-[11px] text-text-muted"><Smartphone className="mt-0.5 h-3 w-3 shrink-0" /> iPhone: open the app from your Home Screen icon for notifications to work.</p>
    </div>
  );
}
