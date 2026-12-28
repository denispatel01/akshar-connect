import React from 'react';
import { PhoneCall, MessageCircle, Search, X } from 'lucide-react';

// Shared building blocks for the Basic-mode screens — one look everywhere:
// rounded cards, soft avatars, big Call / WhatsApp buttons, pill chips.

export const last10 = (m) => String(m || '').replace(/\D/g, '').slice(-10);
export const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || '';
export const initials = (name) => String(name || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean)
  .filter((w, i, a) => i === 0 || i === a.length - 1).map(w => w[0]).join('').toUpperCase().slice(0, 2);
const AVATAR = ['bg-orange-100 text-orange-700', 'bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-700', 'bg-pink-100 text-pink-700'];
export const avatarCls = (id) => AVATAR[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR.length];
export const ageOf = (dob) => {
  if (!dob) return null; const d = new Date(dob); if (isNaN(d)) return null;
  const n = new Date(); let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a >= 0 && a < 120 ? a : null;
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDay = (s) => { const d = new Date(String(s || '').slice(0, 10)); return isNaN(d) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };

export function Card({ className = '', children, ...rest }) {
  return <div className={`rounded-xl border border-border-light bg-surface ${className}`} {...rest}>{children}</div>;
}

export function Avatar({ id, name, size = 'h-10 w-10 text-sm' }) {
  return <span className={`grid shrink-0 place-items-center rounded-full font-black ${size} ${avatarCls(id)}`}>{initials(name)}</span>;
}

export function ContactButtons({ d, waText, onCall, small = false }) {
  const btn = small ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl';
  const mob = last10(d.mobile || d.whatsapp);
  const wa = last10(d.whatsapp || d.mobile);
  if (!mob) return <span className="w-[4.25rem] shrink-0 text-center text-[10px] leading-tight text-text-muted">No mobile</span>;
  return (
    <div className={`flex shrink-0 items-center ${small ? 'gap-1' : 'gap-1.5'}`}>
      <a href={`tel:${mob}`} onClick={onCall} title={`Call ${mob}`} aria-label={`Call ${d.name}`}
        className={`grid ${btn} place-items-center border border-border-light bg-surface text-sky-600 hover:border-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950`}>
        <PhoneCall className="h-4 w-4" />
      </a>
      <a href={`https://wa.me/91${wa}${waText ? `?text=${encodeURIComponent(waText)}` : ''}`} target="_blank" rel="noreferrer" title="WhatsApp" aria-label={`WhatsApp ${d.name}`}
        className={`grid ${btn} place-items-center border border-border-light bg-surface text-emerald-600 hover:border-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950`}>
        <MessageCircle className="h-4 w-4" />
      </a>
    </div>
  );
}

export function Chips({ items, value, onChange }) {
  // items: [id, label, count, Icon?]
  return (
    <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 [scrollbar-width:none]">
      {items.map(([id, label, count, Icon]) => (
        <button key={id} onClick={() => onChange(id)} aria-pressed={value === id}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors
            ${value === id ? 'border-primary/40 bg-primary/10 text-primary font-bold' : 'border-border-light bg-surface text-text-muted hover:border-primary/40 hover:text-text-main'}`}>
          {Icon && <Icon className="h-3 w-3" />}{label}{count != null && <span className={`ml-1 ${value === id ? 'opacity-70' : 'text-text-muted'}`}>{count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = 'Search' }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full rounded-xl border border-border-light bg-surface py-3 pl-10 pr-10 text-sm text-text-main outline-none placeholder:text-text-muted focus:border-primary" />
      {value && (
        <button onClick={() => onChange('')} aria-label="Clear search" className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-text-muted hover:bg-bg-base">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// Conic progress ring with the % in the middle.
export function Ring({ pct, size = 112, inner = 86, label = 'done' }) {
  return (
    <div className="grid shrink-0 place-items-center rounded-full" role="img" aria-label={`${pct}% ${label}`}
      style={{ width: size, height: size, background: `conic-gradient(#10B981 0 ${pct}%, #F59E0B ${pct}% 100%)` }}>
      <div className="grid place-items-center rounded-full bg-surface text-center" style={{ width: inner, height: inner }}>
        <div><p className={`${size > 80 ? 'text-2xl' : 'text-sm'} font-black leading-none text-text-main`}>{pct}%</p>{size > 80 && <p className="text-[10px] font-semibold text-text-muted">{label}</p>}</div>
      </div>
    </div>
  );
}

export function PageHeader({ emoji, title, sub, right }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-black tracking-tight text-text-main">{emoji} {title}</h1>
        {sub && <p className="mt-0.5 text-sm text-text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
