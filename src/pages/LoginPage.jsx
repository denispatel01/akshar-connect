import React, { useState } from 'react';
import { LogIn, Loader2 } from 'lucide-react';
import PinDigitInput from '../components/PinDigitInput';
import { dataService } from '../services/dataService';

export default function LoginPage({ onLoginSuccess }) {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showHelp, setShowHelp] = useState(false);

  const [mobile, setMobile] = useState('');
  const [pin, setPin] = useState('');

  const isMobileValid = mobile.length === 10;
  const isPinValid = pin.length === 6;

  const handleMobileChange = (e) => {
    // Strip everything non-numeric and keep the last 10 digits, so pasting
    // "+91 83472 29948" auto-cleans to "8347229948" (drops country code/spaces).
    let digits = e.target.value.replace(/\D/g, '');
    if (digits.length > 10) digits = digits.slice(-10);
    setMobile(digits);
    setErrorMessage('');
  };

  // One login for everyone: Mobile + 6-digit PIN. Staff use their set PIN;
  // devotees use their date of birth as DDMMYY (e.g. 01-12-95 → 011295).
  const submitLogin = async (pinValue = pin) => {
    setErrorMessage('');
    if (!isMobileValid) return setErrorMessage('Enter a valid 10-digit mobile number');
    if (pinValue.length !== 6) return setErrorMessage('Enter your 6-digit PIN');
    if (loading) return;
    setLoading(true);
    try {
      const res = await dataService.login(mobile, pinValue);
      onLoginSuccess(res.user);
    } catch (err) {
      setErrorMessage('Invalid mobile number or PIN.');
    } finally {
      setLoading(false);
    }
  };
  const handleLoginSubmit = (e) => { e.preventDefault(); submitLogin(); };

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#FFF1E3] via-bg-base to-bg-base dark:from-orange-950/30 flex flex-col items-center px-6 py-10">
      <div className="w-full max-w-sm flex flex-1 flex-col justify-center">
        {/* Brand mark */}
        <div className="flex flex-col items-center text-center">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/25">
            <span className="text-2xl font-bold tracking-tight">AC</span>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-text-main">Akshar Connect</h1>
          <p className="mt-0.5 text-sm text-text-muted">Adajan Satsang Mandal</p>
        </div>

        {/* Card */}
        <div className="mt-8 rounded-2xl border border-border-light bg-surface p-6 shadow-sm">
          <h2 className="text-lg font-bold text-text-main">Welcome back</h2>
          <p className="mt-0.5 text-sm text-text-muted">Jay Swaminarayan 🙏 Sign in to continue</p>

          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            {/* Mobile */}
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">Mobile number</label>
              <div className="flex items-center gap-2 rounded-xl border border-border-light bg-bg-base px-3.5 py-3 focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/15 transition-all">
                <span className="text-sm font-medium text-text-muted">+91</span>
                <input type="text" inputMode="numeric" value={mobile} onChange={handleMobileChange}
                  placeholder="10-digit mobile number" autoFocus
                  className="w-full bg-transparent text-sm font-medium text-text-main outline-none placeholder:text-text-muted/60" />
              </div>
            </div>

            {/* PIN */}
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1.5">6-digit PIN</label>
              <PinDigitInput length={6} value={pin} onChange={(val) => { setPin(val); setErrorMessage(''); }} onComplete={(val) => submitLogin(val)} masked={true} />
              <p className="mt-2 text-[11px] leading-relaxed text-text-muted">
                Devotees: your PIN is your date of birth as <span className="font-semibold text-text-main">DDMMYY</span> — e.g. 01-12-95 → <span className="font-semibold text-text-main">011295</span>.
              </p>
            </div>

            {errorMessage && (
              <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 dark:border-red-900 dark:bg-red-500/15">
                <p className="text-xs font-semibold text-red-600 dark:text-red-300">{errorMessage}</p>
              </div>
            )}

            <button type="submit" disabled={loading || !isPinValid}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white shadow-sm shadow-primary/20 transition-all hover:bg-primary-hover active:scale-[0.99] disabled:opacity-50">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              {loading ? 'Signing in…' : 'Sign in'}
            </button>

            <button type="button" onClick={() => setShowHelp((v) => !v)}
              className="w-full text-center text-[13px] font-semibold text-primary hover:underline">
              Forgot PIN?
            </button>
            {showHelp && (
              <div className="rounded-xl border border-amber-100 bg-amber-50 p-3.5 text-[12px] leading-relaxed text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                <p className="font-bold mb-1">How to sign in</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li><b>Devotees:</b> PIN is your <b>date of birth</b> as DDMMYY (e.g. 01-12-95 → <b>011295</b>). If it doesn't work, ask your Mandal admin to check the date of birth on your record.</li>
                  <li><b>Karyakarta / staff:</b> your mobile &amp; PIN are set by the Mandal admin. For a forgotten or new PIN, please contact the admin — they can view or reset it from <b>Admin → User Management</b>.</li>
                </ul>
              </div>
            )}
          </form>
        </div>

        <p className="mt-6 text-center text-[11px] text-text-muted">
          Use the mobile number &amp; PIN provided by your Mandal admin.
        </p>
      </div>
    </div>
  );
}
