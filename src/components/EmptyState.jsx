import React from 'react';

// Shared empty state — tinted icon tile, small calm type (Groww-style).
export default function EmptyState({ icon: Icon, title, description }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center animate-fade-in">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-[#FDF3E8] text-primary dark:bg-orange-500/15">
        {Icon && <Icon className="h-6 w-6" strokeWidth={1.75} />}
      </div>
      <h3 className="mb-1 text-[14px] font-semibold text-text-main">{title}</h3>
      <p className="max-w-sm text-[12px] text-text-muted">{description}</p>
    </div>
  );
}
