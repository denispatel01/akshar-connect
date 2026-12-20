import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useUiDensity } from '../utils/uiVariant';

// ─────────────────────────────────────────────────────────────────────────────
// Kit — the app's shared "Groww-style" building blocks (Dec 2026).
// Light + dark aware. Use these everywhere so every screen looks the same:
//   <IconTile icon={Phone} tone="green" />           coloured icon square
//   <SectionTitle icon={Star} tone="purple" title="Priority" right={...} />
//   <ListCard> <ListRow icon={FileText} title=".." sub=".." onClick chevron /> </ListCard>
//   <DateBox date="2026-12-20" />                    20 / Dec box for events
//   <StatusDot tone="green">Present</StatusDot>      ● Present
//   <ActionPill tone="green" icon={Phone} href="tel:..">Call</ActionPill>
//   <Label icon={MapPin}>Area</Label>                small muted label with icon
// ─────────────────────────────────────────────────────────────────────────────

export const TONES = {
  orange: { tile: 'bg-[#FDF3E8] text-[#C2620F] dark:bg-orange-500/15 dark:text-orange-300', pill: 'bg-[#FDF3E8] text-[#B75B12] dark:bg-orange-500/15 dark:text-orange-300', dot: 'bg-orange-500' },
  green:  { tile: 'bg-[#ECF7F1] text-[#16794C] dark:bg-emerald-500/15 dark:text-emerald-300', pill: 'bg-[#ECF7F1] text-[#16794C] dark:bg-emerald-500/15 dark:text-emerald-300', dot: 'bg-emerald-500' },
  blue:   { tile: 'bg-[#EEF4FD] text-[#2A63B0] dark:bg-sky-500/15 dark:text-sky-300', pill: 'bg-[#EEF4FD] text-[#2A63B0] dark:bg-sky-500/15 dark:text-sky-300', dot: 'bg-sky-500' },
  purple: { tile: 'bg-[#F5EEFC] text-[#7A3FB0] dark:bg-violet-500/15 dark:text-violet-300', pill: 'bg-[#F5EEFC] text-[#7A3FB0] dark:bg-violet-500/15 dark:text-violet-300', dot: 'bg-violet-500' },
  pink:   { tile: 'bg-[#FDEEF3] text-[#B8325A] dark:bg-pink-500/15 dark:text-pink-300', pill: 'bg-[#FDEEF3] text-[#B8325A] dark:bg-pink-500/15 dark:text-pink-300', dot: 'bg-pink-500' },
  teal:   { tile: 'bg-[#E8F6F7] text-[#167680] dark:bg-teal-500/15 dark:text-teal-300', pill: 'bg-[#E8F6F7] text-[#167680] dark:bg-teal-500/15 dark:text-teal-300', dot: 'bg-teal-500' },
  amber:  { tile: 'bg-[#FEF6E4] text-[#A2612A] dark:bg-amber-500/15 dark:text-amber-300', pill: 'bg-[#FEF6E4] text-[#92400E] dark:bg-amber-500/15 dark:text-amber-300', dot: 'bg-amber-500' },
  red:    { tile: 'bg-[#FDEDEC] text-[#C0392B] dark:bg-red-500/15 dark:text-red-300', pill: 'bg-[#FDEDEC] text-[#C0392B] dark:bg-red-500/15 dark:text-red-300', dot: 'bg-red-500' },
  slate:  { tile: 'bg-[#F1F3F5] text-[#4B5563] dark:bg-white/10 dark:text-gray-300', pill: 'bg-[#F1F3F5] text-[#4B5563] dark:bg-white/10 dark:text-gray-300', dot: 'bg-gray-400' },
};
const tone = (t) => TONES[t] || TONES.orange;

const TILE_SIZE = { xs: 'h-5 w-5 rounded-md [&>svg]:h-3 [&>svg]:w-3', sm: 'h-7 w-7 rounded-lg [&>svg]:h-3.5 [&>svg]:w-3.5', md: 'h-9 w-9 rounded-lg [&>svg]:h-4 [&>svg]:w-4', lg: 'h-11 w-11 rounded-xl [&>svg]:h-5 [&>svg]:w-5' };

export function IconTile({ icon: Icon, tone: t = 'orange', size = 'sm', className = '' }) {
  if (!Icon) return null;
  return <span className={`grid shrink-0 place-items-center ${TILE_SIZE[size] || TILE_SIZE.sm} ${tone(t).tile} ${className}`}><Icon /></span>;
}

export function SectionTitle({ icon, tone: t = 'orange', title, sub, right, className = '' }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <IconTile icon={icon} tone={t} size="sm" />
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[13px] font-semibold text-text-main">{title}</h3>
        {sub && <p className="truncate text-[11px] text-text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function ListCard({ className = '', children }) {
  const ui = useUiDensity();
  return <div className={`divide-y divide-border-light overflow-hidden ${ui.cardRadius} border border-border-light bg-surface ${className}`}>{children}</div>;
}

export function ListRow({ icon, tone: t = 'slate', title, sub, right, onClick, chevron = !!onClick, className = '' }) {
  const ui = useUiDensity();
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`flex w-full items-center gap-2.5 ${ui.cardPad} text-left ${onClick ? 'hover:bg-surface-hover' : ''} ${className}`}>
      {icon && <IconTile icon={icon} tone={t} size="sm" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] font-medium text-text-main">{title}</span>
        {sub && <span className="block truncate text-[11px] text-text-muted">{sub}</span>}
      </span>
      {right}
      {chevron && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-muted" />}
    </Tag>
  );
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function DateBox({ date, className = '' }) {
  const d = date instanceof Date ? date : new Date(String(date || '').slice(0, 10));
  const ok = !isNaN(d);
  return (
    <span className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-border-light bg-surface leading-none ${className}`}>
      <b className="text-[14px] font-semibold text-text-main">{ok ? String(d.getDate()).padStart(2, '0') : '–'}</b>
      <span className="mt-0.5 text-[9.5px] text-text-muted">{ok ? MON[d.getMonth()] : ''}</span>
    </span>
  );
}

export function StatusDot({ tone: t = 'green', children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 text-[11px] text-text-muted ${className}`}><span className={`h-1.5 w-1.5 rounded-full ${tone(t).dot}`} />{children}</span>;
}

export function ActionPill({ tone: t = 'orange', icon: Icon, href, onClick, target, children, className = '' }) {
  const cls = `inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold ${tone(t).pill} ${className}`;
  const inner = <>{Icon && <Icon className="h-3 w-3" />}{children}</>;
  if (href) return <a href={href} target={target} rel={target ? 'noreferrer' : undefined} onClick={(e) => { e.stopPropagation(); onClick?.(e); }} className={cls}>{inner}</a>;
  return <button type="button" onClick={(e) => { e.stopPropagation(); onClick?.(e); }} className={cls}>{inner}</button>;
}

export function Label({ icon: Icon, children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-text-muted ${className}`}>{Icon && <Icon className="h-3 w-3" />}{children}</span>;
}

// Small bordered stat box (Groww's NIFTY/SENSEX boxes).
export function StatBox({ icon, tone: t = 'orange', label, value, onClick, className = '' }) {
  const ui = useUiDensity();
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`min-w-0 ${ui.cardRadius} border border-border-light bg-surface px-2.5 py-2 text-left ${className}`}>
      <span className="flex items-center gap-1 text-[10.5px] text-text-muted">{icon && React.createElement(icon, { className: `h-3 w-3 ${tone(t).tile.split(' ').find(c => c.startsWith('text-'))}` })}{label}</span>
      <span className="block text-[17px] font-semibold leading-tight text-text-main">{value}</span>
    </Tag>
  );
}
