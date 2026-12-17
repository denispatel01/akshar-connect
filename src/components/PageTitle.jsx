import React from 'react';
import { Settings, Mail, Sparkles, Trophy, User, Users, TrendingUp, BarChart3, ClipboardList, BookOpen, Bus, Baby, Brush, Stethoscope } from 'lucide-react';

// One page-title look for every screen: a tinted icon tile, a 17px title and a
// short muted subtitle. Pages pass `icon` (a lucide component) or the older
// `emoji`, which is mapped to a matching lucide icon here.
const EMOJI_ICON = {
  '⚙️': Settings, '✉️': Mail, '✨': Sparkles, '🏆': Trophy, '👤': User, '👥': Users,
  '📈': TrendingUp, '📊': BarChart3, '📋': ClipboardList, '📖': BookOpen, '🚌': Bus,
  '🧒': Baby, '🧹': Brush, '🩺': Stethoscope, // 🪔 (Ghari) stays an emoji — Ghari is left as is.
};

export default function PageTitle({ emoji, icon, title, sub, badge, className = '' }) {
  const Icon = icon || EMOJI_ICON[emoji];
  return (
    <div className={`flex min-w-0 items-center gap-3 ${className}`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#FDF3E8] text-lg text-primary dark:bg-orange-500/15">
        {Icon ? <Icon className="h-[18px] w-[18px]" /> : emoji}
      </span>
      <div className="min-w-0">
        {badge}
        <h1 className="text-[17px] font-semibold leading-tight text-text-main sm:text-lg">{title}</h1>
        {sub && <div className="text-[11.5px] text-text-muted">{sub}</div>}
      </div>
    </div>
  );
}
