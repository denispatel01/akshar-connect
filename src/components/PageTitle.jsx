import React from 'react';

// One page-title look for every screen (same family as the Basic/Home hero):
// a soft emoji tile, a big bold title and a short muted subtitle. Pages keep
// their own action buttons beside it.
export default function PageTitle({ emoji, title, sub, badge, className = '' }) {
  return (
    <div className={`flex min-w-0 items-center gap-3 ${className}`}>
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-orange-50 to-orange-100 text-2xl shadow-sm ring-1 ring-orange-200/70 dark:from-orange-950 dark:to-orange-900/60 dark:ring-orange-900">
        {emoji}
      </span>
      <div className="min-w-0">
        {badge}
        <h1 className="text-[22px] font-black leading-tight tracking-tight text-text-main sm:text-2xl">{title}</h1>
        {sub && <div className="text-xs font-medium text-text-muted sm:text-sm">{sub}</div>}
      </div>
    </div>
  );
}
