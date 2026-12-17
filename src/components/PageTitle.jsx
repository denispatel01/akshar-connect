import React from 'react';

// One page-title look for every screen (same family as the Basic/Home hero):
// a soft emoji tile, a big bold title and a short muted subtitle. Pages keep
// their own action buttons beside it.
export default function PageTitle({ emoji, title, sub, badge, className = '' }) {
  return (
    <div className={`flex min-w-0 items-center gap-3 ${className}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#FDF3E8] text-lg dark:from-orange-950 dark:to-orange-900/60 dark:ring-orange-900">
        {emoji}
      </span>
      <div className="min-w-0">
        {badge}
        <h1 className="text-[17px] font-semibold leading-tight text-text-main sm:text-lg">{title}</h1>
        {sub && <div className="text-[11.5px] text-text-muted">{sub}</div>}
      </div>
    </div>
  );
}
